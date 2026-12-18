
const Workflow = require('./workflow.model');
const WorkflowVersion = require('./workflowVersion.model');
const WorkflowTrigger = require('./workflowTrigger.model');
const validator = require('./workflowValidator.service');
const { NotFoundError, ValidationError, ConflictError } = require('../../shared/errors');

async function create(hospitalId, actorId, data) {
  const check = validator.validate(data);
  if (!check.valid) throw new ValidationError('Workflow invalid', check.errors);

  return Workflow.create({
    ...data,
    hospitalId,
    version: 1,
    status: 'draft',
    createdBy: actorId,
    updatedBy: actorId,
  });
}

async function list(hospitalId, { status, page = 1, limit = 20 } = {}) {
  const q = { hospitalId };
  if (status) q.status = status;
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Workflow.find(q).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    Workflow.countDocuments(q),
  ]);
  return { items, total, page, limit };
}

async function getOne(hospitalId, id) {
  const w = await Workflow.findOne({ _id: id, hospitalId });
  if (!w) throw new NotFoundError('Workflow not found');
  return w;
}

async function update(hospitalId, id, actorId, updates) {
  const w = await getOne(hospitalId, id);
  if (w.status === 'active') {
    throw new ConflictError('Cannot edit an active workflow — deactivate it first');
  }
  Object.assign(w, updates, { updatedBy: actorId });
  const check = validator.validate(w.toObject());
  if (!check.valid) throw new ValidationError('Workflow invalid', check.errors);
  await w.save();
  return w;
}

async function publish(hospitalId, id, actorId) {
  const w = await getOne(hospitalId, id);
  const check = validator.validate(w.toObject());
  if (!check.valid) throw new ValidationError('Cannot publish — workflow invalid', check.errors);

  // Snapshot into workflowVersions
  await WorkflowVersion.create({
    hospitalId,
    workflowId: w._id,
    version: w.version,
    snapshot: {
      name: w.name,
      description: w.description,
      trigger: w.trigger,
      nodes: w.nodes,
      edges: w.edges,
    },
    publishedBy: actorId,
    publishedAt: new Date(),
  });

  // Rebuild trigger mapping
  await WorkflowTrigger.deleteOne({ workflowId: w._id });
  if (w.trigger.type === 'event') {
    await WorkflowTrigger.create({
      hospitalId,
      event: w.trigger.event,
      workflowId: w._id,
      workflowVersion: w.version,
      active: true,
    });
  }

  w.status = 'active';
  w.publishedAt = new Date();
  w.publishedBy = actorId;
  await w.save();

  // Scheduled trigger — register with the scheduler (must run after status is 'active')
  if (w.trigger.type === 'scheduled') {
    const schedService = require('./triggers/scheduledTrigger.service');
    await schedService.schedule(w._id).catch((e) => {
      require('../../config/logger').error({ err: e.message }, 'workflow schedule failed');
    });
  }

  return w;
}

async function deactivate(hospitalId, id, actorId) {
  const w = await getOne(hospitalId, id);
  w.status = 'inactive';
  w.updatedBy = actorId;
  await w.save();
  await WorkflowTrigger.updateOne({ workflowId: w._id }, { active: false });

  if (w.trigger.type === 'scheduled') {
    const schedService = require('./triggers/scheduledTrigger.service');
    await schedService.unschedule(w._id).catch(() => {});
  }

  return w;
}

async function validateOnly(hospitalId, body) {
  return validator.validate(body);
}

module.exports = { create, list, getOne, update, publish, deactivate, validateOnly };