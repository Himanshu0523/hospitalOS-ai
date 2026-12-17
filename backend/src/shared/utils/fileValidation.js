
// Allowlist of MIME types by category. Rejects executables, scripts, HTML.
// Also sniffs the buffer's magic bytes to catch a mislabeled file.

const ALLOWED = {
    default: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'],
    id_proof: ['application/pdf', 'image/png', 'image/jpeg'],
    image: ['image/png', 'image/jpeg', 'image/webp'],
    claim: ['application/pdf', 'image/png', 'image/jpeg'],
};

// Magic byte prefixes
const MAGIC = {
    'application/pdf': [0x25, 0x50, 0x44, 0x46],       // %PDF
    'image/png': [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A],
    'image/jpeg': [0xFF, 0xD8, 0xFF],
    'image/webp': null,                                 // RIFF....WEBP — partial match
};

function startsWith(buf, bytes) {
    if (!bytes) return true;
    if (buf.length < bytes.length) return false;
    for (let i = 0; i < bytes.length; i++) if (buf[i] !== bytes[i]) return false;
    return true;
}

function validateFile(buffer, mimetype, category = 'default') {
    if (!buffer || buffer.length === 0) throw new Error('Empty file');
    if (buffer.length > 20 * 1024 * 1024) throw new Error('File too large (max 20MB)');

    const allowed = ALLOWED[category] || ALLOWED.default;
    if (!allowed.includes(mimetype)) {
        throw new Error(`File type "${mimetype}" not allowed for "${category}"`);
    }

    // Magic byte check for common types
    const magic = MAGIC[mimetype];
    if (magic && !startsWith(buffer, magic)) {
        throw new Error(`File content does not match declared type ${mimetype}`);
    }

    // Reject files containing obvious script content (heuristic)
    const head = buffer.slice(0, 2048).toString('utf8').toLowerCase();
    if (head.includes('<script') || head.includes('<?php')) {
        throw new Error('Suspicious content detected');
    }

    return true;
}

module.exports = { validateFile, ALLOWED };