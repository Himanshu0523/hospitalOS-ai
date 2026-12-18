
// Iterates over an array in context. Each iteration runs the bodyNodeId's chain.
// The body chain must eventually jump back to the loop node (either via explicit
// nextNodeId or by having an edge back to the loop node).
//
// Config:
//   itemsField:   context path to array (e.g. 'items' or 'payload.appointments')
//   bodyNodeId:   id of the first node in the loop body
//   maxIterations: safety cap (default 100)

function getField(ctx, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
}

async function execute({ node, context, execution }) {
  const itemsField = node.config.itemsField;
  const bodyNodeId = node.config.bodyNodeId;
  const maxIterations = node.config.maxIterations || 100;

  const items = getField(context, itemsField);
  if (!Array.isArray(items)) {
    return { output: { skipped: true, reason: 'itemsField is not an array' }, context };
  }
  if (items.length === 0) {
    return { output: { skipped: true, reason: 'empty array' }, context };
  }

  // Determine current iteration from execution state
  const existing = execution.loopState?.nodeId === node.id ? execution.loopState.iteration : 0;
  const startIndex = existing;

  if (startIndex >= items.length || startIndex >= maxIterations) {
    // Loop complete
    return {
      output: { completed: true, iterations: startIndex, itemsCount: items.length },
      context,
      stop: false, // will flow to next edge
    };
  }

  return {
    output: { iteration: startIndex, total: items.length },
    context: { ...context, _currentItem: items[startIndex] },
    loopEmit: true,
    loopNodeId: node.id,
    nextItemIndex: startIndex,
    items,
  };
}

module.exports = { execute };