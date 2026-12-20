
const PromptVersion = require('./promptVersion.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

async function create(hospitalId, actorId, { name, content, description }) {
  const latest = await PromptVersion.findOne({ hospitalId, name }).sort({ version: -1 }).lean();
  const version = (latest?.version || 0) + 1;
  return PromptVersion.create({ hospitalId, name, version, content, description, active: true, createdBy: actorId });
}

async function getActive(hospitalId, name) {
  return PromptVersion.findOne({ hospitalId, name, active: true }).sort({ version: -1 }).lean();
}

async function getVersion(hospitalId, name, version) {
  return PromptVersion.findOne({ hospitalId, name, version }).lean();
}

async function list(hospitalId, { name } = {}) {
  const q = { hospitalId };
  if (name) q.name = name;
  return PromptVersion.find(q).sort({ name: 1, version: -1 }).lean();
}

async function activate(hospitalId, id) {
  const p = await PromptVersion.findOne({ _id: id, hospitalId });
  if (!p) throw new NotFoundError('Prompt version not found');
  await PromptVersion.updateMany({ hospitalId, name: p.name }, { active: false });
  p.active = true;
  await p.save();
  return p;
}

async function deactivate(hospitalId, id) {
  const p = await PromptVersion.findOne({ _id: id, hospitalId });
  if (!p) throw new NotFoundError('Prompt version not found');
  p.active = false;
  await p.save();
  return p;
}

async function incrementUsage(id) {
  await PromptVersion.updateOne({ _id: id }, { $inc: { usageCount: 1 } }).catch(() => {});
}

module.exports = { create, getActive, getVersion, list, activate, deactivate, incrementUsage };