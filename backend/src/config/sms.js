
// Provider-agnostic SMS sender.
// 'stream' logs to console (dev). 'twilio' uses the Twilio SDK.

let twilioClient = null;

function getTwilioClient() {
    if (!twilioClient) {
        // Lazy require so the SDK isn't needed in stream mode
        const twilio = require('twilio');
        twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    }
    return twilioClient;
}

async function sendSms({ to, body }) {
    const provider = process.env.SMS_PROVIDER || 'stream';

    if (provider === 'twilio') {
        const client = getTwilioClient();
        const msg = await client.messages.create({
            from: process.env.TWILIO_FROM,
            to,
            body,
        });
        return { sid: msg.sid, status: msg.status };
    }

    // 'stream' — log it
    console.log(`[sms:stream] to=${to} body=${body.slice(0, 200)}`);
    return { sid: `stream-${Date.now()}`, status: 'queued' };
}

module.exports = { sendSms };