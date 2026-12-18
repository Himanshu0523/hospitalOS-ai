// PUBLIC route (no auth middleware). Auth is by HMAC signature.
// Mounts BEFORE express.json() so we get the raw body for signature verification.

const express = require('express');
const Hospital = require('../../hospitals/hospital.model');
const service = require('./webhookTrigger.service');

const router = express.Router();

// Must be mounted with express.raw({ type: '*' })
router.post('/:hospitalCode/:path', async (req, res) => {
  try {
    const hospital = await Hospital.findOne({ code: req.params.hospitalCode.toUpperCase() });
    if (!hospital) return res.status(404).json({ success: false, error: 'Unknown hospital' });

    const rawBody = req.body.toString('utf8');
    const signature = req.headers['x-webhook-signature'] || req.headers['x-hub-signature'] || '';

    const result = await service.handle({
      hospitalId: hospital._id,
      path: req.params.path,
      rawBody,
      signature,
      headers: req.headers,
    });

    // Always return 200 for delivered webhooks unless payload itself was invalid
    if (result.error) return res.status(400).json({ success: false, error: result.error });
    res.json({ success: true, matched: result.matched, executions: result.executions });
  } catch (e) {
    console.error('[webhook] handler error:', e.message);
    res.status(500).json({ success: false, error: 'Webhook processing failed' });
  }
});

module.exports = router;