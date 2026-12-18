// src/modules/automation/nodes/index.js
module.exports = {
  trigger: require('./trigger.node'),
  validate: require('./validate.node'),
  condition: require('./condition.node'),
  tool: require('./tool.node'),
  approval: require('./approval.node'),
  notify: require('./notify.node'),
  loop: require('./loop.node'),
  delay: require('./delay.node'),
};