// src/config/email.js
// Provider-agnostic email transport.
// 'stream' provider logs email content — useful for dev and tests.
// Swap to 'smtp' or 'sendgrid' in production via EMAIL_PROVIDER env var.

const nodemailer = require('nodemailer');
const config = require('./env');

function buildTransport() {
    const provider = process.env.EMAIL_PROVIDER || 'stream';

    if (provider === 'smtp') {
        return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
            : undefined,
        });
    }

    if (provider === 'sendgrid') {
        return nodemailer.createTransport({
        host: 'smtp.sendgrid.net',
        port: 587,
        auth: { user: 'apikey', pass: process.env.SENDGRID_API_KEY },
        });
    }

    // 'stream' — logs emails to console, doesn't actually send
    return nodemailer.createTransport({
        streamTransport: true,
        newline: 'unix',
        buffer: true,
    });
}

let transport = null;

function getTransport() {
    if (!transport) transport = buildTransport();
    return transport;
}

async function sendEmail({ to, subject, text, html, attachments }) {
    const from = process.env.EMAIL_FROM || 'HospitalOS <no-reply@hospitalos.local>';
    const info = await getTransport().sendMail({ from, to, subject, text, html, attachments });

    if ((process.env.EMAIL_PROVIDER || 'stream') === 'stream') {
        const msg = info.message?.toString?.() || info.message;
        console.log(`[email:stream] to=${to} subject=${subject}`);
        if (process.env.NODE_ENV !== 'test') {
            console.log('[email:stream] body:', msg?.slice?.(0, 800));
        }
    }
    return { messageId: info.messageId, accepted: info.accepted, rejected: info.rejected };
}

module.exports = { sendEmail };