// Pauses execution and resumes after N milliseconds.
// Config: { durationMs } or { durationSeconds } or { durationMinutes }

async function execute({ node, context }) {
  const ms = node.config.durationMs
    || (node.config.durationSeconds ? node.config.durationSeconds * 1000 : 0)
    || (node.config.durationMinutes ? node.config.durationMinutes * 60 * 1000 : 0);

  if (!ms || ms <= 0) {
    return { output: { skipped: true, reason: 'no duration' }, context };
  }
  if (ms > 24 * 60 * 60 * 1000) {
    throw new Error('Delay exceeds 24 hours — use a scheduled trigger instead');
  }

  const resumeAt = new Date(Date.now() + ms);
  return {
    paused: true,
    delayMs: ms,
    resumeAt,
    output: { delayMs: ms, resumeAt: resumeAt.toISOString() },
    context,
  };
}

module.exports = { execute };