// src/modules/automation/toolValidator.service.js
// Lightweight JSON-schema validation without adding a dependency.
// Schema shape:
//   { requiredFields: ['a','b'], fields: { a: 'string', b: 'number', c: { type: 'string', enum: [...] } } }

function validateInput(schema, input) {
    if (!schema) return { valid: true };

    const errors = [];
    const obj = input || {};

    for (const field of schema.requiredFields || []) {
        if (obj[field] == null) errors.push(`Missing required field: ${field}`);
    }

    for (const [field, rule] of Object.entries(schema.fields || {})) {
        const value = obj[field];
        if (value == null) continue;   // optional unless in requiredFields

        const type = typeof rule === 'string' ? rule : rule.type;
        const ruleObj = typeof rule === 'object' ? rule : {};

        if (type === 'string' && typeof value !== 'string') errors.push(`Field "${field}" must be a string`);
        else if (type === 'number' && typeof value !== 'number') errors.push(`Field "${field}" must be a number`);
        else if (type === 'boolean' && typeof value !== 'boolean') errors.push(`Field "${field}" must be a boolean`);
        else if (type === 'array' && !Array.isArray(value)) errors.push(`Field "${field}" must be an array`);
        else if (type === 'object' && (typeof value !== 'object' || Array.isArray(value))) errors.push(`Field "${field}" must be an object`);

        if (ruleObj.enum && !ruleObj.enum.includes(value)) {
            errors.push(`Field "${field}" must be one of: ${ruleObj.enum.join(', ')}`);
        }
        if (ruleObj.min != null && typeof value === 'number' && value < ruleObj.min) {
            errors.push(`Field "${field}" must be ≥ ${ruleObj.min}`);
        }
        if (ruleObj.max != null && typeof value === 'number' && value > ruleObj.max) {
            errors.push(`Field "${field}" must be ≤ ${ruleObj.max}`);
        }
        if (ruleObj.pattern && typeof value === 'string' && !new RegExp(ruleObj.pattern).test(value)) {
            errors.push(`Field "${field}" does not match pattern ${ruleObj.pattern}`);
        }
    }

    return { valid: errors.length === 0, errors };
}

module.exports = { validateInput }; 