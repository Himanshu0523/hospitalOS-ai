require('../setup');
const validator = require('../../src/modules/automation/workflowValidator.service');

describe('workflowValidator — unit', () => {
  const base = () => ({
    name: 'Test Workflow',
    trigger: { type: 'manual' },
    nodes: [
      { id: 't', type: 'trigger', config: {} },
      { id: 'n', type: 'notify', config: { title: 'Hi' } },
    ],
    edges: [{ from: 't', to: 'n' }],
  });

  test('valid workflow passes', () => {
    const r = validator.validate(base());
    expect(r.valid).toBe(true);
  });

  test('missing name fails', () => {
    const w = base(); w.name = '';
    expect(validator.validate(w).valid).toBe(false);
  });

  test('missing trigger fails', () => {
    const w = base(); delete w.trigger;
    expect(validator.validate(w).valid).toBe(false);
  });

  test('event trigger without event name fails', () => {
    const w = base(); w.trigger = { type: 'event' };
    expect(validator.validate(w).valid).toBe(false);
  });

  test('cycle rejected', () => {
    const w = base();
    w.edges = [{ from: 't', to: 'n' }, { from: 'n', to: 't' }];
    const r = validator.validate(w);
    expect(r.valid).toBe(false);
    expect(r.errors.some(e => /cycle/i.test(e))).toBe(true);
  });

  test('unreachable node rejected', () => {
    const w = base();
    w.nodes.push({ id: 'orphan', type: 'notify', config: {} });
    const r = validator.validate(w);
    expect(r.valid).toBe(false);
    expect(r.errors.some(e => /unreachable/i.test(e))).toBe(true);
  });

  test('duplicate node ids rejected', () => {
    const w = base();
    w.nodes.push({ id: 't', type: 'notify', config: {} });
    expect(validator.validate(w).valid).toBe(false);
  });

  test('multiple trigger nodes rejected', () => {
    const w = base();
    w.nodes.push({ id: 't2', type: 'trigger', config: {} });
    w.edges.push({ from: 't2', to: 'n' });
    expect(validator.validate(w).valid).toBe(false);
  });

  test('loop node requires itemsField and bodyNodeId', () => {
    const w = base();
    w.nodes.push({ id: 'l', type: 'loop', config: {} });
    w.edges.push({ from: 'n', to: 'l' });
    const r = validator.validate(w);
    expect(r.valid).toBe(false);
    expect(r.errors.some(e => /itemsField|bodyNodeId/i.test(e))).toBe(true);
  });

  test('delay node requires duration', () => {
    const w = base();
    w.nodes.push({ id: 'd', type: 'delay', config: {} });
    w.edges.push({ from: 'n', to: 'd' });
    expect(validator.validate(w).valid).toBe(false);
  });

  test('agent node requires agentName', () => {
    const w = base();
    w.nodes.push({ id: 'a', type: 'agent', config: {} });
    w.edges.push({ from: 'n', to: 'a' });
    expect(validator.validate(w).valid).toBe(false);
  });

  test('integration node requires provider', () => {
    const w = base();
    w.nodes.push({ id: 'i', type: 'integration', config: {} });
    w.edges.push({ from: 'n', to: 'i' });
    expect(validator.validate(w).valid).toBe(false);
  });

  test('scheduled trigger requires valid 5-field cron', () => {
    const w = base(); w.trigger = { type: 'scheduled', cron: 'invalid' };
    expect(validator.validate(w).valid).toBe(false);
    w.trigger.cron = '0 8 * * *';
    expect(validator.validate(w).valid).toBe(true);
  });

  test('webhook trigger requires path', () => {
    const w = base(); w.trigger = { type: 'webhook' };
    expect(validator.validate(w).valid).toBe(false);
    w.trigger.webhookPath = 'payment-done';
    expect(validator.validate(w).valid).toBe(true);
  });

  test('condition trigger requires event + field + op', () => {
    const w = base(); w.trigger = { type: 'condition', condition: {} };
    expect(validator.validate(w).valid).toBe(false);
    w.trigger.condition = { event: 'x', field: 'y', op: 'gt' };
    expect(validator.validate(w).valid).toBe(true);
  });
});