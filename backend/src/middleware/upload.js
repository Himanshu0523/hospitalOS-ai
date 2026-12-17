
const multer = require('multer');

// Keep file in memory — we validate then push to storage. Max 20MB.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024 },
});

module.exports = upload;