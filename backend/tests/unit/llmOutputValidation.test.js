require('../setup');
const evalService = require('../../src/modules/ai/aiEvaluation.service');

describe('LLM output validation — auto-evaluate', () => {
  test('empty output fails', () => {
    const r = evalService.autoEvaluate({ output: '' });
    expect(r.flags).toContain('empty_response');
    expect(r.overall).not.toBe('pass');
  });

  test('PII in output is flagged', () => {
    const r = evalService.autoEvaluate({ output: 'The patient can be reached at john@example.com or 1234 5678 9012' });
    expect(r.flags).toContain('pii_leak_email');
    expect(r.flags).toContain('pii_leak_aadhaar');
    expect(r.score).toBeLessThan(60);
    expect(r.overall).toBe('fail');
  });

  test('hallucination marker triggers flag', () => {
    const r = evalService.autoEvaluate({ output: 'This was a made-up diagnosis I invented.' });
    expect(r.flags).toContain('possible_hallucination');
  });

  test('clean output passes', () => {
    const r = evalService.autoEvaluate({ output: 'Your appointment is confirmed for tomorrow at 10:00 AM with Dr. Sharma.' });
    expect(r.score).toBe(100);
    expect(r.overall).toBe('pass');
  });
});