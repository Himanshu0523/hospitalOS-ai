
// Evaluates a simple predicate against the context.
// config.predicate is a JSON-safe expression like:
//   { field: 'input.amount', op: 'gt', value: 5000 }
// Supported ops: eq, ne, gt, gte, lt, lte, contains, exists
function getField(ctx, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
}

async function execute({ node, context }) {
  const predicate = node.config.predicate;
  const actual = getField(context, predicate.field);
  const expected = predicate.value;
  let result = false;

  switch (predicate.op) {
    case 'eq':       result = actual === expected; break;
    case 'ne':       result = actual !== expected; break;
    case 'gt':       result = Number(actual) > Number(expected); break;
    case 'gte':      result = Number(actual) >= Number(expected); break;
    case 'lt':       result = Number(actual) < Number(expected); break;
    case 'lte':      result = Number(actual) <= Number(expected); break;
    case 'contains': result = String(actual ?? '').includes(String(expected)); break;
    case 'exists':   result = Boolean(actual); break;
    default:         result = false;
  }

  return {
    output: { field: predicate.field, op: predicate.op, actual, result },
    context: { ...context, [`_condition_${node.id}`]: result },
    branch: result ? 'true' : 'false',
  };
}

module.exports = { execute };