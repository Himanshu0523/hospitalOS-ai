
// Runs a Zod schema against `context.input` (or the whole context if no input).
// Fails the node on validation error.
const { z } = require('zod');
const { ValidationError } = require('../../../shared/errors');

// Built-in named schemas
const SCHEMAS = {
  appointment: z.object({
    appointmentId: z.string().optional(),
    patientId: z.string().optional(),
    doctorId: z.string().optional(),
  }).passthrough(),
  patient: z.object({
    patientId: z.string().optional(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
  }).passthrough(),
  invoice: z.object({
    invoiceId: z.string().optional(),
    total: z.coerce.number().optional(),
  }).passthrough(),
};

async function execute({ node, context }) {
  const schemaName = node.config.schema;
  const schema = SCHEMAS[schemaName];
  if (!schema) throw new ValidationError(`Unknown schema: ${schemaName}`);

  const target = node.config.field
    ? { [node.config.field]: context[node.config.field] }
    : context;

  const result = schema.safeParse(target);
  if (!result.success) {
    throw new ValidationError('Validation failed', result.error.issues);
  }

  return { output: { valid: true, schema: schemaName }, context };
}

module.exports = { execute };