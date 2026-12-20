const toolService = require('../tool.service');
const AgentTool = require('../agentTool.model');
const User = require('../../users/user.model');
const Approval = require('../../approvals/approval.model');
const logger = require('../../../config/logger');

async function execute({ node, context, execution }) {
    const toolName = node.config.tool;
    if (!toolName) throw new Error('tool node requires config.tool');

    const tool = await AgentTool.findOne({ name: toolName }).lean();
    if (!tool) throw new Error(`Tool "${toolName}" not registered`);

    // Approval gate
    const requiresApproval = node.config.requiresApproval !== undefined
        ? node.config.requiresApproval
        : (tool.requiresApproval === true);

    if (requiresApproval && !(context._toolApproved?.[toolName])) {
        const approval = await Approval.create({
            hospitalId: execution.hospitalId,
            action: `tool.invoke.${toolName}`,
            resourceType: 'WorkflowExecution',
            resourceId: execution._id,
            payload: {
                workflowId: execution.workflowId.toString(),
                executionId: execution._id.toString(),
                nodeId: node.id,
                toolName,
                input: node.config.input || context,
            },
            requestedBy: execution.triggeredBy || execution.hospitalId,
            reason: node.config.reason || `Tool "${toolName}" requires approval`,
            status: 'pending',
        });
        return {
            paused: true,
            approvalId: approval._id,
            output: { approvalId: approval._id.toString(), toolName, status: 'pending' },
            context,
        };
    }

    // Mark approved in context so resume doesn't re-pause
    const ctx = {
        ...context,
        _toolApproved: { ...(context._toolApproved || {}), [toolName]: true },
    };

    // Resolve actor — the workflow may be triggered by a user or by an event
    let actorId = execution.triggeredBy || null;
    let actorRoles = [];
    let actorPermissions = [];

    if (actorId) {
        try {
            const user = await User.findById(actorId).populate('roles').lean();
            if (user) {
                actorRoles = (user.roles || []).map((r) => r.name);
                const permSet = new Set();
                for (const role of user.roles || []) {
                    for (const p of role.permissions || []) permSet.add(p);
                }
                actorPermissions = Array.from(permSet);
            }
        } catch (e) {
            logger.warn({ err: e.message, actorId }, 'could not resolve actor for tool call');
        }
    } else {
        // System-triggered execution — grant a synthetic system role
        actorRoles = ['system'];
        actorPermissions = ['*']; // system bypasses requiredPermissions; allowedRoles on tool still applies
    }

    // Prepare input
    const input = node.config.input || ctx;

    const output = await toolService.execute({
        toolName,
        hospitalId: execution.hospitalId,
        actorId,
        actorRoles,
        actorPermissions,
        agentName: node.config.agentName || null,
        input,
        workflowExecutionId: execution._id,
        workflowNodeId: node.id,
        node,
        context: ctx,
    });

    return { output, context: { ...ctx, [`_tool_${node.id}`]: output } };
}

module.exports = { execute };