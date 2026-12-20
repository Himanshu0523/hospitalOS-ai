
// Redacts likely-PHI values before persisting to conversation history.
// Conservative — better to over-redact than to leak.
const PATTERNS = [
  // Emails
  { re: /\b[\w._%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, mask: '[EMAIL]' },
  // Phone (Indian 10-digit, plus generic +xx and - and space forms)
  { re: /\b(?:\+?\d{1,3}[\s-]?)?\d{10}\b/g, mask: '[PHONE]' },
  // Aadhaar (12-digit grouped in 4s)
  { re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, mask: '[AADHAAR]' },
  // PAN (5 letters, 4 digits, 1 letter)
  { re: /\b[A-Z]{5}\d{4}[A-Z]\b/g, mask: '[PAN]' },
  // Dates of birth — dd-mm-yyyy or yyyy-mm-dd
  { re: /\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g, mask: '[DATE]' },
  { re: /\b\d{2}\/\d{2}\/(?:19|20)\d{2}\b/g, mask: '[DATE]' },
  // Credit card-like
  { re: /\b(?:\d[ -]*?){13,16}\b/g, mask: '[CARD]' },
];

function redact(text) {
  if (typeof text !== 'string') return text;
  let out = text;
  for (const { re, mask } of PATTERNS) out = out.replace(re, mask);
  return out;
}

// Redact deeply within objects (for tool results / meta)
function redactObject(obj) {
  if (obj == null) return obj;
  if (typeof obj === 'string') return redact(obj);
  if (Array.isArray(obj)) return obj.map(redactObject);
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) out[k] = redactObject(v);
    return out;
  }
  return obj;
}

module.exports = { redact, redactObject };