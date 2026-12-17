// src/modules/audit/auditExport.routes.js
const express = require('express');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const PERMISSIONS = require('../../shared/constants/permissions');
const AuditLog = require('./auditLog.model');

const router = express.Router();
router.use(authenticate, tenantScope);

function escapeCsv(v) {
  if (v == null) return '';
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

router.get('/export', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try {
    const { from, to, resourceType, action, limit = 10000 } = req.query;
    const q = { hospitalId: req.hospitalId };
    if (from || to) {
      q.createdAt = {};
      if (from) q.createdAt.$gte = new Date(from);
      if (to) q.createdAt.$lte = new Date(to);
    }
    if (resourceType) q.resourceType = resourceType;
    if (action) q.action = action;

    const items = await AuditLog.find(q)
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit, 10) || 10000, 50000))
      .lean();

    const headers = ['timestamp','actorId','actorRole','action','resourceType','resourceId','status','ip','requestId'];
    const lines = [headers.join(',')];
    for (const it of items) {
      lines.push([
        it.createdAt?.toISOString?.() || '',
        it.actorId || '',
        (it.actorRole || []).join('|'),
        it.action || '',
        it.resourceType || '',
        it.resourceId || '',
        it.status || '',
        it.ip || '',
        it.requestId || '',
      ].map(escapeCsv).join(','));
    }

    const csv = lines.join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="audit-log-${new Date().toISOString().slice(0,10)}.csv"`);
    res.send(csv);
  } catch (e) { next(e); }
});

module.exports = router;