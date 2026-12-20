// Simple rate limiter using ToolCallLog counts (rolling 60-second window).
// No Redis needed — Mongo count is fast enough at MVP scale.

const ToolCallLog = require('./toolCallLog.model');
const { ConflictError } = require('../../shared/errors');

async function checkRateLimit(tool, hospitalId, actorId) {
    const windowStart = new Date(Date.now() - 60 * 1000);

    // Per-tool total
    if (tool.rateLimitPerMinute) {
        const total = await ToolCallLog.countDocuments({
            hospitalId, toolName: tool.name, calledAt: { $gte: windowStart },
        });
        if (total >= tool.rateLimitPerMinute) {
            throw new ConflictError(`Tool "${tool.name}" rate limit reached (${tool.rateLimitPerMinute}/min)`, {
                code: 'TOOL_RATE_LIMITED', retryAfterSeconds: 60,
            });
        }
    }

    // Per-user per-tool
    if (tool.rateLimitPerUserPerMinute && actorId) {
            const perUser = await ToolCallLog.countDocuments({
            hospitalId, toolName: tool.name, actorId, calledAt: { $gte: windowStart },
        });
        if (perUser >= tool.rateLimitPerUserPerMinute) {
            throw new ConflictError(`Tool "${tool.name}" per-user rate limit reached (${tool.rateLimitPerUserPerMinute}/min)`, {
                code: 'TOOL_USER_RATE_LIMITED', retryAfterSeconds: 60,
            });
        }
    }
}

module.exports = { checkRateLimit };