
// Sends a notification via the existing pipeline.
const publisher = require('../../../events/publisher');
const notificationService = require('../../notifications/notification.service');

async function execute({ node, context, execution }) {
  const title = node.config.title || 'Workflow notification';
  const body = node.config.body
    ? node.config.body.replace(/\{\{(\w+)\}\}/g, (_, k) => String(context[k] ?? ''))
    : '';

  // Persist + broadcast via existing notifications system
  await notificationService.create({
    hospitalId: execution.hospitalId,
    type: 'workflow.notification',
    title,
    body,
    data: { workflowId: execution.workflowId.toString(), executionId: execution._id.toString(), context },
    priority: node.config.priority || 'normal',
    channel: 'in_app',
  }).catch(() => {});

  // Also publish to outbox for external observers
  await publisher.publish(execution.hospitalId, 'workflow.notify', {
    hospitalId: execution.hospitalId.toString(),
    executionId: execution._id.toString(),
    title,
    body,
  }).catch(() => {});

  return { output: { notified: true, title }, context };
}

module.exports = { execute };