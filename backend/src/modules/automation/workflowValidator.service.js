// Static validation of a workflow definition before publish / execute.
// Returns { valid: bool, errors: string[] }.
const NODE_TYPES = ['trigger','validate','condition','tool','approval','notify','loop','delay','agent','integration'];
const TRIGGER_TYPES = ['event', 'manual', 'scheduled', 'webhook', 'condition'];

function validate(workflow) {
    const errors = [];

    if (!workflow.name || workflow.name.trim().length < 3) {
        errors.push('Workflow name is required (min 3 chars)');
    }

    // Trigger
    if (!workflow.trigger || !TRIGGER_TYPES.includes(workflow.trigger.type)) {
        errors.push(`Trigger.type must be one of: ${TRIGGER_TYPES.join(', ')}`);
    }
    const t = workflow.trigger || {};
    if (t.type === 'event' && !t.event) {
        errors.push('Trigger.event is required when trigger.type = event');
    }
    if (t.type === 'scheduled' && !t.cron) {
        errors.push('Trigger.cron is required when trigger.type = scheduled');
    }
    if (t.type === 'scheduled' && t.cron) {
        // quick cron sanity check (5 fields)
        const parts = t.cron.trim().split(/\s+/);
        if (parts.length !== 5) errors.push('Trigger.cron must be 5-field cron (m h dom mon dow)');
    }
    if (t.type === 'webhook' && !t.webhookPath) {
        errors.push('Trigger.webhookPath is required when trigger.type = webhook');
    }
    if (t.type === 'webhook' && !/^[a-z0-9\-_]+$/i.test(t.webhookPath || '')) {
        errors.push('Trigger.webhookPath must be alphanumeric / dashes / underscores');
    }
    if (t.type === 'condition') {
        if (!t.condition?.event) errors.push('Trigger.condition.event is required');
        if (!t.condition?.field) errors.push('Trigger.condition.field is required');
        if (!t.condition?.op) errors.push('Trigger.condition.op is required');
    }

    // Nodes
    if (!Array.isArray(workflow.nodes) || workflow.nodes.length === 0) {
        errors.push('At least one node is required');
        return { valid: false, errors };
    }

    const nodeIds = new Set();
    const triggerCount = { count: 0 };

    for (const node of workflow.nodes) {
        if (!node.id) {
            errors.push('Every node must have an id');
            continue;
        }
        if (nodeIds.has(node.id)) errors.push(`Duplicate node id: ${node.id}`);
        nodeIds.add(node.id);

        if (!NODE_TYPES.includes(node.type)) {
            errors.push(`Unknown node type: ${node.type}`);
        }
        if (node.type === 'trigger') triggerCount.count++;

        if (node.type === 'validate' && !node.config?.schema) {
            errors.push(`Node ${node.id}: validate requires config.schema`);
        }
        if (node.type === 'tool' && !node.config?.tool) {
            errors.push(`Node ${node.id}: tool node requires config.tool`);
        }
        if (node.type === 'condition' && !node.config?.predicate) {
            errors.push(`Node ${node.id}: condition node requires config.predicate`);
        }
        if (node.type === 'loop' && !node.config?.itemsField) {
            errors.push(`Node ${node.id}: loop requires config.itemsField`);
        }
        if (node.type === 'loop' && !node.config?.bodyNodeId) {
            errors.push(`Node ${node.id}: loop requires config.bodyNodeId`);
        }
        if (node.type === 'delay' && !node.config?.durationMs && !node.config?.durationSeconds) {
            errors.push(`Node ${node.id}: delay requires config.durationMs or durationSeconds`);
        }
        if (node.type === 'agent' && !node.config?.agentName) {
            errors.push(`Node ${node.id}: agent node requires config.agentName`);
        }
        if (node.type === 'integration' && !node.config?.provider) {
            errors.push(`Node ${node.id}: integration node requires config.provider`);
        }
    }

    if (triggerCount.count === 0) errors.push('Workflow must have exactly one trigger node');
    if (triggerCount.count > 1) errors.push('Workflow can have at most one trigger node');

    // Edges
    if (!Array.isArray(workflow.edges)) workflow.edges = [];
    const edgePairs = new Set();
    const adjacency = new Map();
    for (const node of workflow.nodes) adjacency.set(node.id, []);

    for (const edge of workflow.edges) {
        if (!nodeIds.has(edge.from)) errors.push(`Edge references unknown "from": ${edge.from}`);
        if (!nodeIds.has(edge.to)) errors.push(`Edge references unknown "to": ${edge.to}`);
        const key = `${edge.from}→${edge.to}${edge.branch || ''}`;
        if (edgePairs.has(key)) errors.push(`Duplicate edge: ${key}`);
        edgePairs.add(key);
        if (nodeIds.has(edge.from)) adjacency.get(edge.from).push({ to: edge.to, branch: edge.branch });
    }

    // Verify loop bodyNodeId references exist (after nodeIds is fully populated)
    for (const node of workflow.nodes) {
        if (node.type === 'loop' && node.config?.bodyNodeId && !nodeIds.has(node.config.bodyNodeId)) {
            errors.push(`Node ${node.id}: loop bodyNodeId "${node.config.bodyNodeId}" not found`);
        }
    }

    // Cycle detection (DFS)
    const visit = (id, path, onPath) => {
        if (onPath.has(id)) return true;
        if (path.has(id)) return false;
        path.add(id);
        onPath.add(id);
        for (const { to } of adjacency.get(id) || []) {
            if (visit(to, path, onPath)) return true;
        }
        onPath.delete(id);
        return false;
    };
    for (const id of nodeIds) {
        if (visit(id, new Set(), new Set())) {
            errors.push('Workflow has a cycle — node execution must terminate');
            break;
        }
    }

    // Every node except the trigger must be reachable from the trigger node
    const triggerNode = workflow.nodes.find((n) => n.type === 'trigger');
    if (triggerNode) {
        const reachable = new Set();
        const stack = [triggerNode.id];
        while (stack.length) {
            const cur = stack.pop();
            if (reachable.has(cur)) continue;
            reachable.add(cur);
            for (const { to } of adjacency.get(cur) || []) stack.push(to);
            const curNode = workflow.nodes.find((n) => n.id === cur);
            if (curNode?.type === 'loop' && curNode.config?.bodyNodeId) {
                stack.push(curNode.config.bodyNodeId);
            }
        }
        for (const node of workflow.nodes) {
            if (!reachable.has(node.id)) errors.push(`Node "${node.id}" is unreachable from trigger`);
        }
    }

    return { valid: errors.length === 0, errors };
}

module.exports = { validate, NODE_TYPES, TRIGGER_TYPES };