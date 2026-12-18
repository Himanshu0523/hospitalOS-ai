
// Entry point — passes through the incoming context unchanged.
async function execute({ context }) {
  return { output: { received: true }, context };
}

module.exports = { execute };