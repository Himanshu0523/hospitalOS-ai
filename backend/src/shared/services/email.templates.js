
// Simple templates. Keep text-only + basic HTML — no external CSS.

function wrap(title, bodyHtml) {
  return `<!doctype html>
<html><body style="font-family:Arial,sans-serif;background:#f4f5f7;padding:24px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:8px;padding:24px;">
    <h2 style="color:#1a365d;margin-top:0;">${title}</h2>
    ${bodyHtml}
    <hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
    <p style="font-size:12px;color:#888;">HospitalOS · This message contains confidential information. If you received it in error, please delete it.</p>
  </div>
</body></html>`;
}

const passwordReset = ({ name, link }) => ({
  subject: 'HospitalOS — Reset your password',
  text: `Hi ${name},\n\nUse this link to reset your password (valid for 1 hour):\n${link}\n\nIf you did not request this, ignore this email.\n\n— HospitalOS`,
  html: wrap('Reset your password', `
    <p>Hi ${name},</p>
    <p>Use the link below to reset your password. It's valid for <strong>1 hour</strong>.</p>
    <p><a href="${link}" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">Reset password</a></p>
    <p style="font-size:13px;color:#666;">Or copy this URL: <code>${link}</code></p>
    <p>If you did not request this, you can ignore this email.</p>
  `),
});

const emailVerification = ({ name, link }) => ({
  subject: 'HospitalOS — Verify your email',
  text: `Hi ${name},\n\nVerify your email address using this link (valid for 24 hours):\n${link}\n\n— HospitalOS`,
  html: wrap('Verify your email', `
    <p>Hi ${name},</p>
    <p>Please verify your email address. This link is valid for <strong>24 hours</strong>.</p>
    <p><a href="${link}" style="display:inline-block;background:#16a34a;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">Verify email</a></p>
    <p style="font-size:13px;color:#666;">Or copy: <code>${link}</code></p>
  `),
});

const appointmentReminder = ({ name, doctorName, when, where }) => ({
  subject: 'HospitalOS — Appointment reminder',
  text: `Hi ${name},\n\nThis is a reminder of your appointment with ${doctorName} on ${when}.\nLocation: ${where || 'HospitalOS'}\n\n— HospitalOS`,
  html: wrap('Appointment reminder', `
    <p>Hi ${name},</p>
    <p>This is a reminder of your upcoming appointment.</p>
    <ul>
      <li><strong>Doctor:</strong> ${doctorName}</li>
      <li><strong>When:</strong> ${when}</li>
      <li><strong>Location:</strong> ${where || 'HospitalOS'}</li>
    </ul>
    <p>Please arrive 10 minutes early.</p>
  `),
});

const invoiceIssued = ({ name, invoiceNumber, total, currency = '₹' }) => ({
  subject: `HospitalOS — Invoice ${invoiceNumber}`,
  text: `Hi ${name},\n\nInvoice ${invoiceNumber} for ${currency}${total} has been issued to your account.\n\n— HospitalOS`,
  html: wrap('Invoice issued', `
    <p>Hi ${name},</p>
    <p>Invoice <strong>${invoiceNumber}</strong> for <strong>${currency}${total}</strong> has been issued to your account.</p>
  `),
});

const labResultReady = ({ name, testNames }) => ({
  subject: 'HospitalOS — Lab results ready',
  text: `Hi ${name},\n\nYour lab results are ready for review: ${testNames.join(', ')}.\n\nLog in to view them.\n\n— HospitalOS`,
  html: wrap('Lab results ready', `
    <p>Hi ${name},</p>
    <p>Your lab results are ready for the following test(s):</p>
    <ul>${testNames.map(t => `<li>${t}</li>`).join('')}</ul>
    <p>Log in to the patient portal to view them.</p>
  `),
});

module.exports = { passwordReset, emailVerification, appointmentReminder, invoiceIssued, labResultReady };