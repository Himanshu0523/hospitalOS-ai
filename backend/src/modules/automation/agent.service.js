const axios = require('axios');
const AgentRegistry = require('./agentRegistry.model');
const AgentRun = require('../ai/agentRun.model');
const AgentTool = require('./agentTool.model');

const { NotFoundError, ValidationError, ConflictError, ForbiddenError } = require('../../shared/errors');
const logger = require('../../config/logger');
const aiUsageService = require('../ai/aiUsage.service');


//  CRUD 
async function create(hospitalId, actorId, data) {
    if (!data.name || !data.endpoint) {
        throw new ValidationError('name and endpoint are required');
    }
    try {
        return await AgentRegistry.create({ ...data, hospitalId });
    } catch (e) {
        if (e.code === 11000) throw new ConflictError(`Agent "${data.name}" already exists`);
        throw e;
    }
}

async function list(hospitalId, { enabled } = {}) {
    const q = { hospitalId };
    if (enabled !== undefined) q.enabled = enabled === 'true' || enabled === true;
    return AgentRegistry.find(q).sort({ name: 1 }).lean();
}

async function getOne(hospitalId, id) {
    const a = await AgentRegistry.findOne({ _id: id, hospitalId });
    if (!a) throw new NotFoundError('Agent not found');
    return a;
}

async function getByName(hospitalId, name) {
    const a = await AgentRegistry.findOne({ hospitalId, name, enabled: true });
    if (!a) throw new NotFoundError(`Agent "${name}" not found or disabled`);
    return a;
}

async function update(hospitalId, id, updates) {
    const a = await AgentRegistry.findOneAndUpdate(
        { _id: id, hospitalId },
        { $set: { ...updates, version: undefined } }, // version handled separately
        { new: true, runValidators: true }
    );
    if (!a) throw new NotFoundError('Agent not found');
    // Bump version when config changes
    await AgentRegistry.updateOne({ _id: id }, { $inc: { version: 1 } });
    return getOne(hospitalId, id);
}

async function disable(hospitalId, id) {
    const a = await AgentRegistry.findOneAndUpdate(
        { _id: id, hospitalId },
        { enabled: false }, { new: true }
    );
    if (!a) throw new NotFoundError('Agent not found');
    return a;
}

//  Invocation 
// Called from: (a) workflow tool node with type='agent', (b) direct API test.
async function invoke({ hospitalId, actorId, actorRoles, agentName, input, workflowExecutionId, workflowNodeId, actorToken }) {
    const agent = await getByName(hospitalId, agentName);
    if (!agent.enabled) throw new ConflictError(`Agent "${agentName}" is disabled`);

    // Per-agent RBAC
    if (Array.isArray(agent.allowedRoles) && agent.allowedRoles.length > 0) {
        const ok = actorRoles.some((r) => agent.allowedRoles.includes(r));
        if (!ok) throw new ForbiddenError(`Agent "${agentName}" not permitted for roles: ${actorRoles.join(',')}`);
    }

    // Validate input if schema provided
    if (agent.inputSchema) {
        try {
            // Very lightweight validation — schema is expected to be { requiredFields: [...] }
            const missing = (agent.inputSchema.requiredFields || []).filter(f => input?.[f] == null);
            if (missing.length) throw new ValidationError(`Missing required fields: ${missing.join(', ')}`);
        } catch (e) {
            throw new ValidationError(`Input validation failed: ${e.message}`);
        }
    }

    // Daily quota check
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayCount = await AgentRun.countDocuments({
        hospitalId, agentName,
        createdAt: { $gte: todayStart },
    });
    if (agent.maxRunsPerDay && todayCount >= agent.maxRunsPerDay) {
        throw new ConflictError(`Agent "${agentName}" daily quota reached (${agent.maxRunsPerDay})`);
    }

    // Create the run record up front (so a failed run is still tracked)
    const run = await AgentRun.create({
        hospitalId,
        userId: actorId,
        agentName: agent.name,
        agentRegistryId: agent._id,
        workflowExecutionId,
        workflowNodeId,
        input: sanitizeInput(input),
        status: 'success',
        requiresHumanApproval: agent.requiresApproval,
    });

    const startMs = Date.now();

    try {
        // Call agent endpoint
        const headers = { 'Content-Type': 'application/json' };
        if (actorToken) headers.Authorization = `Bearer ${actorToken}`;
        const payload = { input, context: { hospitalId: hospitalId.toString() } };

        const resp = await axios({
            method: agent.method || 'POST',
            url: agent.endpoint,
            data: payload,
            headers,
            timeout: 30000,
        });

        const durationMs = Date.now() - startMs;
        run.output = resp.data;
        run.durationMs = durationMs;
        await run.save();

        // Record LLM usage
        if (resp.data?.llmUsage) {
            await aiUsageService.record({
                hospitalId,
                actorId,
                agentName,
                agentRunId: run._id,
                workflowExecutionId,
                provider: resp.data.llmUsage.provider || agent.provider,
                model: resp.data.llmUsage.model || agent.model,
                promptTokens: resp.data.llmUsage.promptTokens || 0,
                completionTokens: resp.data.llmUsage.completionTokens || 0,
                totalTokens: resp.data.llmUsage.totalTokens || 0,
                estimatedCostUsd: resp.data.llmUsage.estimatedCostUsd || 0,
                latencyMs: durationMs,
                status: 'success',
            }).catch((e) => logger.warn({ err: e.message }, 'usage record failed'));
        }

        return { run: run._id.toString(), output: resp.data };
    } catch (e) {
        const durationMs = Date.now() - startMs;
        run.status = 'failed';
        run.error = e.message;
        run.durationMs = durationMs;
        await run.save();

        // Also record failed usage
        await aiUsageService.record({
            hospitalId,
            actorId,
            agentName,
            agentRunId: run._id,
            workflowExecutionId,
            provider: agent.provider,
            model: agent.model,
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
            estimatedCostUsd: 0,
            latencyMs: durationMs,
            status: 'failed',
            error: e.message,
        }).catch(() => {});

        logger.error({ err: e.message, agentName, runId: run._id }, 'agent invocation failed');
        throw new Error(`Agent "${agentName}" failed: ${e.message}`);
    }
}

function sanitizeInput(input) {
    if (!input || typeof input !== 'object') return {};
    // Strip likely-PHI keys before logging
    const PHI_KEYS = ['phone', 'email', 'address', 'ssn', 'aadhaar', 'dob', 'dateOfBirth'];
    const out = { ...input };
    for (const k of PHI_KEYS) {
        if (out[k]) out[k] = '[REDACTED]';
    }
    return out;
}

module.exports = { create, list, getOne, getByName, update, disable, invoke };