// src/modules/automation/workflowExecutor.service.js
const Workflow = require('./workflow.model');
const WorkflowExecution = require('./workflowExecution.model');
const WorkflowNodeExecution = require('./workflowNodeExecution.model');
const nodeHandlers = require('./nodes');
const { NotFoundError, ConflictError } = require('../../shared/errors');
const logger = require('../../config/logger');
const { Queue } = require('bullmq');
const redis = require('../../config/redis');

// Delay queue for pause-and-resume
const delayQueue = redis
  ? new Queue('workflow-delay', {
      connection: redis,
      defaultJobOptions: { removeOnComplete: 50, removeOnFail: 50, attempts: 3 },
    })
  : { add: async () => null, close: async () => {} };

const MAX_NODES_PER_EXECUTION = 500;
const MAX_PARALLEL_BRANCHES = 20;

//    Helpers                                         
function findNextNode(workflow, currentNodeId, branchLabel = null) {
  const edges = workflow.edges || [];
  if (branchLabel) {
    const branchEdge = edges.find(e => e.from === currentNodeId && e.branch === branchLabel);
    if (branchEdge) return workflow.nodes.find(n => n.id === branchEdge.to);
  }
  const edge = edges.find(e => e.from === currentNodeId && (!branchLabel || !e.branch));
  if (!edge) return null;
  return workflow.nodes.find(n => n.id === edge.to);
}

// Return ALL outgoing edges from a node (for fan-out detection)
function outgoingEdges(workflow, nodeId) {
  return (workflow.edges || []).filter(e => e.from === nodeId);
}

//    Retry wrapper                                   
async function executeWithRetry(handler, { node, context, execution, workflow }) {
  const retry = node.retry || {};
  const maxAttempts = Math.max(1, retry.maxAttempts || 1);
  const backoffMs = retry.backoffMs || 1000;
  const backoffType = retry.backoffType || 'exponential';
  const retryOn = retry.retryOn || [];
  const timeoutMs = node.timeoutMs || 60000;

  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      // Timeout wrapper — Promise.race with a timeout
      const result = await Promise.race([
        handler.execute({ node, context, execution, workflow }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Node timeout after ${timeoutMs}ms`)), timeoutMs)
        ),
      ]);
      return { ok: true, result, attempts: attempt };
    } catch (e) {
      lastError = e;
      // If retryOn specified, only retry if error message matches
      if (retryOn.length > 0) {
        const matches = retryOn.some((s) => e.message?.includes(s));
        if (!matches) return { ok: false, error: e, attempts: attempt };
      }
      if (attempt < maxAttempts) {
        const delay = backoffType === 'exponential'
          ? backoffMs * Math.pow(2, attempt - 1)
          : backoffMs;
        logger.warn({ nodeId: node.id, attempt, err: e.message, backoffMs: delay }, 'node retry');
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  return { ok: false, error: lastError, attempts: maxAttempts };
}

//    Main entry: start a new execution              
async function start({ hospitalId, workflowId, trigger, input, actorId }) {
  const workflow = await Workflow.findOne({ _id: workflowId, hospitalId });
  if (!workflow) throw new NotFoundError('Workflow not found');
  if (workflow.status !== 'active') throw new ConflictError(`Workflow is ${workflow.status}, not active`);

  // Idempotency check
  if (trigger.eventId) {
    const existing = await WorkflowExecution.findOne({
      hospitalId, workflowId, 'trigger.eventId': trigger.eventId,
    });
    if (existing) return existing;
  }

  let execution;
  try {
    execution = await WorkflowExecution.create({
      hospitalId, workflowId,
      workflowVersion: workflow.version,
      trigger, input: input || {},
      status: 'running',
      triggeredBy: actorId,
    });
  } catch (e) {
    if (e.code === 11000) {
      return WorkflowExecution.findOne({
        hospitalId, workflowId, 'trigger.eventId': trigger.eventId,
      });
    }
    throw e;
  }

  const triggerNode = workflow.nodes.find(n => n.type === 'trigger');
  if (!triggerNode) {
    execution.status = 'failed';
    execution.error = 'Workflow has no trigger node';
    await execution.save();
    return execution;
  }

  await runFromNode(execution, workflow, triggerNode.id, input || {}, { nodeCount: 0 });
  return execution;
}

//    Node runner (sequential with fan-out + loop support)     
async function runFromNode(execution, workflow, nodeId, context, state) {
  if (state.nodeCount > MAX_NODES_PER_EXECUTION) {
    execution.status = 'failed';
    execution.error = `Exceeded max nodes per execution (${MAX_NODES_PER_EXECUTION})`;
    execution.completedAt = new Date();
    execution.durationMs = execution.completedAt - execution.startedAt;
    await execution.save();
    return;
  }

  let currentId = nodeId;

  while (currentId) {
    // Cancellation check — reload status from DB
    const fresh = await WorkflowExecution.findById(execution._id).select('status').lean();
    if (['cancelling', 'cancelled'].includes(fresh?.status)) {
      execution.status = 'cancelled';
      execution.completedAt = new Date();
      execution.durationMs = execution.completedAt - execution.startedAt;
      execution.currentNodeId = null;
      await execution.save();
      return;
    }

    const node = workflow.nodes.find(n => n.id === currentId);
    if (!node) {
      execution.status = 'failed';
      execution.error = `Node not found: ${currentId}`;
      await execution.save();
      return;
    }

    const handler = nodeHandlers[node.type];
    if (!handler) {
      execution.status = 'failed';
      execution.error = `No handler for node type: ${node.type}`;
      await execution.save();
      return;
    }

    const nodeExec = await WorkflowNodeExecution.create({
      hospitalId: execution.hospitalId,
      executionId: execution._id,
      nodeId: node.id,
      nodeType: node.type,
      input: { context, config: node.config },
      status: 'running',
      startedAt: new Date(),
    });

    const startMs = Date.now();
    const { ok, result, error, attempts } = await executeWithRetry(
      handler, { node, context, execution, workflow }
    );

    if (!ok) {
      nodeExec.status = 'failed';
      nodeExec.error = `${error.message} (attempts: ${attempts})`;
      nodeExec.completedAt = new Date();
      nodeExec.durationMs = Date.now() - startMs;
      await nodeExec.save();

      execution.status = 'failed';
      execution.error = `Node ${node.id} failed: ${error.message} (attempts: ${attempts})`;
      execution.currentNodeId = node.id;
      execution.completedAt = new Date();
      execution.durationMs = execution.completedAt - execution.startedAt;
      await execution.save();
      return;
    }

    nodeExec.output = result.output;
    nodeExec.status = result.paused ? 'pending' : 'succeeded';
    nodeExec.completedAt = new Date();
    nodeExec.durationMs = Date.now() - startMs;
    await nodeExec.save();

    //  PAUSE: approval                       
    if (result.paused && result.approvalId) {
      execution.status = 'waiting_approval';
      execution.currentNodeId = node.id;
      execution.approvalId = result.approvalId;
      execution.output = result.output;
      await execution.save();
      return;
    }

    //  PAUSE: delay 
    if (result.paused && result.delayMs) {
      execution.status = 'waiting_delay';
      execution.currentNodeId = node.id;
      execution.output = result.output;
      await execution.save();

      // Schedule a BullMQ delay job to resume
      await delayQueue.add(
        'resume-delay',
        {
          executionId: execution._id.toString(),
          nodeId: node.id,
          resumeAt: result.resumeAt || new Date(Date.now() + result.delayMs).toISOString(),
        },
        { delay: result.delayMs, jobId: `delay:${execution._id}:${node.id}` }
      );
      return;
    }

    //  FAN OUT: parallel branches 
    if (result.fanOut && result.fanOut.length > 0) {
      if (result.fanOut.length > MAX_PARALLEL_BRANCHES) {
        execution.status = 'failed';
        execution.error = `Too many parallel branches (${result.fanOut.length} > ${MAX_PARALLEL_BRANCHES})`;
        await execution.save();
        return;
      }
      execution.status = 'running';
      execution.branches = result.fanOut.map((b, i) => ({
        branchId: `b${i}`,
        status: 'running',
        currentNodeId: b.nodeId,
        context: b.context,
        startedAt: new Date(),
      }));
      await execution.save();

      // Run all branches in parallel
      await Promise.all(result.fanOut.map((b, i) =>
        runBranch(execution, workflow, i, b.nodeId, b.context, state)
      ));

      // Check if all branches completed successfully
      const updated = await WorkflowExecution.findById(execution._id);
      execution.branches = updated.branches;
      const failed = updated.branches.some(b => b.status === 'failed');
      const allDone = updated.branches.every(b => ['completed', 'failed'].includes(b.status));

      if (failed) {
        execution.status = 'failed';
        execution.error = 'One or more parallel branches failed';
        execution.completedAt = new Date();
        execution.durationMs = execution.completedAt - execution.startedAt;
        await execution.save();
        return;
      }
      if (!allDone) {
        // Branch paused (approval or delay) — exit, will resume when it completes
        return;
      }

      // Merge branch contexts back (last wins on conflict — simple strategy)
      const merged = { ...context };
      for (const b of updated.branches) {
        if (b.context) Object.assign(merged, b.context);
      }
      context = merged;

      // Continue from the merge node (if defined)
      const mergeNodeId = node.config?.mergeAt;
      if (mergeNodeId) {
        state.nodeCount++;
        currentId = mergeNodeId;
        continue;
      }
      // No merge — done
      execution.status = 'completed';
      execution.completedAt = new Date();
      execution.durationMs = execution.completedAt - execution.startedAt;
      execution.currentNodeId = null;
      execution.output = context;
      await execution.save();
      return;
    }

    //  LOOP 
    if (result.loopEmit) {
      const { loopNodeId, nextItemIndex, items } = result;
      const loopNode = workflow.nodes.find(n => n.id === loopNodeId);
      const maxIterations = loopNode?.config?.maxIterations || 100;

      if (nextItemIndex >= items.length || nextItemIndex >= maxIterations) {
        // Loop done — continue from loop node's outgoing edge
        execution.loopState = undefined;
        execution.output = context;
        await execution.save();
        const next = findNextNode(workflow, loopNodeId, null);
        if (!next) {
          execution.status = 'completed';
          execution.completedAt = new Date();
          execution.durationMs = execution.completedAt - execution.startedAt;
          execution.currentNodeId = null;
          await execution.save();
          return;
        }
        state.nodeCount++;
        currentId = next.id;
        continue;
      }

      // Persist loop state and run next iteration
      execution.loopState = {
        nodeId: loopNodeId,
        iteration: nextItemIndex + 1,
        maxIterations,
        items,
      };
      execution.output = context;
      await execution.save();

      // Run body for this item — the loop body is the node's bodyNodeId
      const bodyNodeId = loopNode.config.bodyNodeId;
      const bodyCtx = { ...context, _loop: { item: items[nextItemIndex], index: nextItemIndex, total: items.length } };
      state.nodeCount++;
      // Execute body chain, then loop back
      const bodyCompleted = await runLoopBody(execution, workflow, bodyNodeId, bodyCtx, loopNodeId, nextItemIndex, items, state);
      if (!bodyCompleted) return;   // body paused or failed — exit
      // Loop body ran — re-enter loop node
      currentId = loopNodeId;
      context = bodyCtx;
      continue;
    }

    // Normal — merge context
    context = result.context || context;
    execution.output = context;
    execution.currentNodeId = node.id;
    await execution.save();

    // Determine next node
    let nextId = null;
    if (result.nextNodeId) nextId = result.nextNodeId;
    else if (result.stop) nextId = null;
    else {
      // Detect fan-out: multiple outgoing edges with no branch labels
      const edges = outgoingEdges(workflow, node.id).filter(e => !e.branch);
      if (edges.length > 1 && !result.branch) {
        // Implicit parallel — fan out to all outgoing edges
        execution.status = 'running';
        execution.branches = edges.map((e, i) => ({
          branchId: `b${i}`,
          status: 'running',
          currentNodeId: e.to,
          context,
          startedAt: new Date(),
        }));
        await execution.save();
        await Promise.all(edges.map((e, i) =>
          runBranch(execution, workflow, i, e.to, context, state)
        ));
        const updated = await WorkflowExecution.findById(execution._id);
        execution.branches = updated.branches;
        const failed = updated.branches.some(b => b.status === 'failed');
        if (failed) {
          execution.status = 'failed';
          execution.error = 'One or more parallel branches failed';
          execution.completedAt = new Date();
          execution.durationMs = execution.completedAt - execution.startedAt;
          await execution.save();
          return;
        }
        // Branch pause — exit
        if (updated.branches.some(b => b.status === 'running')) return;
        // Merge and continue from mergeAt or finish
        const mergeNodeId = node.config?.mergeAt;
        if (mergeNodeId) { currentId = mergeNodeId; state.nodeCount++; continue; }
        execution.status = 'completed';
        execution.completedAt = new Date();
        execution.durationMs = execution.completedAt - execution.startedAt;
        execution.currentNodeId = null;
        await execution.save();
        return;
      }
      const next = edges[0] ? workflow.nodes.find(n => n.id === edges[0].to) : null;
      nextId = next ? next.id : null;
    }

    state.nodeCount++;
    currentId = nextId;
  }

  // Reached end — complete
  execution.status = 'completed';
  execution.completedAt = new Date();
  execution.durationMs = execution.completedAt - execution.startedAt;
  execution.currentNodeId = null;
  await execution.save();
}

//  Run a single parallel branch 
async function runBranch(execution, workflow, branchIdx, nodeId, context, parentState) {
  let currentId = nodeId;
  const state = { ...parentState };

  while (currentId) {
    // Cancellation check
    const fresh = await WorkflowExecution.findById(execution._id).select('status').lean();
    if (['cancelling','cancelled'].includes(fresh?.status)) return;

    const node = workflow.nodes.find(n => n.id === currentId);
    if (!node) {
      await WorkflowExecution.updateOne(
        { _id: execution._id, 'branches.branchId': `b${branchIdx}` },
        { $set: { 'branches.$.status': 'failed' } }
      );
      return;
    }

    const handler = nodeHandlers[node.type];
    if (!handler) {
      await WorkflowExecution.updateOne(
        { _id: execution._id, 'branches.branchId': `b${branchIdx}` },
        { $set: { 'branches.$.status': 'failed' } }
      );
      return;
    }

    const nodeExec = await WorkflowNodeExecution.create({
      hospitalId: execution.hospitalId,
      executionId: execution._id,
      nodeId: node.id,
      nodeType: node.type,
      input: { context, config: node.config, branchId: `b${branchIdx}` },
      status: 'running',
      startedAt: new Date(),
    });

    const startMs = Date.now();
    const { ok, result, error, attempts } = await executeWithRetry(
      handler, { node, context, execution, workflow }
    );

    if (!ok) {
      nodeExec.status = 'failed';
      nodeExec.error = `${error.message} (attempts: ${attempts})`;
      nodeExec.completedAt = new Date();
      nodeExec.durationMs = Date.now() - startMs;
      await nodeExec.save();
      await WorkflowExecution.updateOne(
        { _id: execution._id, 'branches.branchId': `b${branchIdx}` },
        { $set: { 'branches.$.status': 'failed' } }
      );
      return;
    }

    nodeExec.output = result.output;
    nodeExec.status = result.paused ? 'pending' : 'succeeded';
    nodeExec.completedAt = new Date();
    nodeExec.durationMs = Date.now() - startMs;
    await nodeExec.save();

    context = result.context || context;
    await WorkflowExecution.updateOne(
      { _id: execution._id, 'branches.branchId': `b${branchIdx}` },
      { $set: { 'branches.$.context': context, 'branches.$.currentNodeId': node.id } }
    );

    if (result.paused) {
      // Branch paused — mark the whole execution as waiting
      return;
    }

    let nextId = null;
    if (result.nextNodeId) nextId = result.nextNodeId;
    else if (result.stop) nextId = null;
    else {
      const next = findNextNode(workflow, node.id, result.branch || null);
      nextId = next ? next.id : null;
    }
    currentId = nextId;
    state.nodeCount++;
  }

  // Branch finished
  await WorkflowExecution.updateOne(
    { _id: execution._id, 'branches.branchId': `b${branchIdx}` },
    { $set: { 'branches.$.status': 'completed', 'branches.$.context': context, 'branches.$.completedAt': new Date() } }
  );
}

//  Loop body runner 
async function runLoopBody(execution, workflow, bodyNodeId, bodyCtx, loopNodeId, itemIndex, items, state) {
  let currentId = bodyNodeId;
  let guard = 0;
  const MAX_BODY_STEPS = 50;

  while (currentId && guard++ < MAX_BODY_STEPS) {
    // Cancellation check
    const fresh = await WorkflowExecution.findById(execution._id).select('status').lean();
    if (['cancelling','cancelled'].includes(fresh?.status)) return false;

    const node = workflow.nodes.find(n => n.id === currentId);
    if (!node) return false;

    const handler = nodeHandlers[node.type];
    if (!handler) return false;

    const nodeExec = await WorkflowNodeExecution.create({
      hospitalId: execution.hospitalId,
      executionId: execution._id,
      nodeId: node.id,
      nodeType: node.type,
      input: { context: bodyCtx, config: node.config, loop: { item: items[itemIndex], index: itemIndex } },
      status: 'running',
      startedAt: new Date(),
    });

    const startMs = Date.now();
    const { ok, result, error } = await executeWithRetry(
      handler, { node, context: bodyCtx, execution, workflow }
    );

    if (!ok) {
      nodeExec.status = 'failed';
      nodeExec.error = error.message;
      nodeExec.completedAt = new Date();
      nodeExec.durationMs = Date.now() - startMs;
      await nodeExec.save();
      execution.status = 'failed';
      execution.error = `Loop body node ${node.id} failed: ${error.message}`;
      execution.completedAt = new Date();
      await execution.save();
      return false;
    }

    nodeExec.output = result.output;
    nodeExec.status = result.paused ? 'pending' : 'succeeded';
    nodeExec.completedAt = new Date();
    nodeExec.durationMs = Date.now() - startMs;
    await nodeExec.save();

    if (result.paused) return false;

    bodyCtx = result.context || bodyCtx;

    // If the body node explicitly jumps back to loop node → end this iteration
    if (result.nextNodeId === loopNodeId) return true;

    // Find next in body
    let nextId = null;
    if (result.nextNodeId) nextId = result.nextNodeId;
    else if (result.stop) nextId = null;
    else {
      const next = findNextNode(workflow, node.id, result.branch || null);
      nextId = next ? next.id : null;
    }
    // If next is outside the loop (a jump back to loop node) → end iteration
    if (nextId === loopNodeId) return true;
    currentId = nextId;
  }
  return true;
}

//  Resume after approval (existing) 
async function resumeAfterApproval(executionId, approvalDecision) {
  const execution = await WorkflowExecution.findById(executionId);
  if (!execution) throw new NotFoundError('Execution not found');
  if (execution.status !== 'waiting_approval') {
    throw new ConflictError(`Execution is ${execution.status}, not waiting_approval`);
  }

  const workflow = await Workflow.findOne({ _id: execution.workflowId, hospitalId: execution.hospitalId });
  if (!workflow) throw new NotFoundError('Workflow not found');

  if (approvalDecision === 'rejected') {
    execution.status = 'rejected';
    execution.completedAt = new Date();
    execution.durationMs = execution.completedAt - execution.startedAt;
    await execution.save();
    return execution;
  }

  execution.status = 'running';
  execution.approvalId = null;

  const approvalNodeId = execution.currentNodeId;
  const approvalNode = workflow.nodes.find(n => n.id === approvalNodeId);
  if (!approvalNode) {
    execution.status = 'failed';
    execution.error = 'Approval node no longer exists in workflow';
    await execution.save();
    return execution;
  }

  const next = findNextNode(workflow, approvalNodeId, null);
  const context = { ...(execution.output || {}), approval: { decision: 'approved' } };
  await execution.save();

  if (!next) {
    execution.status = 'completed';
    execution.completedAt = new Date();
    execution.durationMs = execution.completedAt - execution.startedAt;
    execution.currentNodeId = null;
    await execution.save();
    return execution;
  }

  await runFromNode(execution, workflow, next.id, context, { nodeCount: 0 });
  return execution;
}

//  Resume after delay 
async function resumeAfterDelay(executionId) {
  const execution = await WorkflowExecution.findById(executionId);
  if (!execution) throw new NotFoundError('Execution not found');
  if (execution.status !== 'waiting_delay') return execution;

  const workflow = await Workflow.findOne({ _id: execution.workflowId, hospitalId: execution.hospitalId });
  if (!workflow) throw new NotFoundError('Workflow not found');

  execution.status = 'running';
  await execution.save();

  const delayNodeId = execution.currentNodeId;
  const next = findNextNode(workflow, delayNodeId, null);
  if (!next) {
    execution.status = 'completed';
    execution.completedAt = new Date();
    execution.durationMs = execution.completedAt - execution.startedAt;
    execution.currentNodeId = null;
    await execution.save();
    return execution;
  }

  await runFromNode(execution, workflow, next.id, execution.output || {}, { nodeCount: 0 });
  return execution;
}

//  Cancel execution 
async function cancelExecution(hospitalId, executionId, actorId) {
  const exec = await WorkflowExecution.findOne({ _id: executionId, hospitalId });
  if (!exec) throw new NotFoundError('Execution not found');
  if (['completed','failed','cancelled','rejected'].includes(exec.status)) {
    throw new ConflictError(`Execution is ${exec.status}, cannot cancel`);
  }

  const prevStatus = exec.status;
  exec.status = 'cancelling';
  await exec.save();

  // If waiting_approval — mark the approval cancelled
  if (exec.approvalId) {
    const Approval = require('../approvals/approval.model');
    await Approval.updateOne(
      { _id: exec.approvalId, status: 'pending' },
      { status: 'rejected', decidedBy: actorId, decidedAt: new Date(), decisionNote: 'Cancelled with workflow' }
    );
  }

  // The executor's next cancellation check will flip to 'cancelled'. If it's
  // waiting on a delay or approval, no loop will run — set now.
  if (['waiting_approval','waiting_delay'].includes(prevStatus)) {
    exec.status = 'cancelled';
    exec.completedAt = new Date();
    exec.durationMs = exec.completedAt - exec.startedAt;
    await exec.save();
  }
  return exec;
}

//  Query helpers 
async function getExecution(hospitalId, executionId) {
  const exec = await WorkflowExecution.findOne({ _id: executionId, hospitalId }).lean();
  if (!exec) throw new NotFoundError('Execution not found');
  const nodeExecs = await WorkflowNodeExecution
    .find({ executionId: exec._id })
    .sort({ startedAt: 1 }).lean();
  return { execution: exec, nodes: nodeExecs };
}

async function listExecutions(hospitalId, workflowId, { page = 1, limit = 20 } = {}) {
  const wf = await Workflow.findOne({ _id: workflowId, hospitalId }).lean();
  if (!wf) throw new NotFoundError('Workflow not found');

  const q = { hospitalId, workflowId };
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    WorkflowExecution.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    WorkflowExecution.countDocuments(q),
  ]);
  return { items, total, page, limit };
}

module.exports = {
  start, resumeAfterApproval, resumeAfterDelay, cancelExecution,
  getExecution, listExecutions, delayQueue,
};