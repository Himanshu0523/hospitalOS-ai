// src/config/storage.js
// Provider-agnostic object storage.
// - 'minio' or 's3' → AWS SDK v3 against S3 API
// - 'local' → saves under LOCAL_STORAGE_DIR and serves via signed JWTs

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
    S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand,
    HeadBucketCommand, CreateBucketCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const jwt = require('jsonwebtoken');
const config = require('./env');

const provider = process.env.STORAGE_PROVIDER || 'local';
const bucket = process.env.S3_BUCKET || 'hospitalos-docs';

let s3 = null;
function client() {
    if (!s3) {
        s3 = new S3Client({
            region: process.env.S3_REGION || 'us-east-1',
            endpoint: process.env.S3_ENDPOINT,
            forcePathStyle: (process.env.S3_FORCE_PATH_STYLE || 'true') === 'true',
            credentials: {
                accessKeyId: process.env.S3_ACCESS_KEY,
                secretAccessKey: process.env.S3_SECRET_KEY,
            },
        });
    }
    return s3;
}

async function ensureBucket() {
    if (provider === 'local') {
        const dir = path.resolve(process.env.LOCAL_STORAGE_DIR || './uploads');
        fs.mkdirSync(dir, { recursive: true });
        return;
    }
    try {
        await client().send(new HeadBucketCommand({ Bucket: bucket }));
    } catch (e) {
            if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) {
            await client().send(new CreateBucketCommand({ Bucket: bucket }));
            console.log(`[storage] created bucket ${bucket}`);
        } else {
            throw e;
        }
    }
}

// Key format: hospitalId/resourceType/resourceId/fileId-filename
function buildKey(hospitalId, resourceType, resourceId, filename) {
    const safeName = filename.replace(/[^\w.\-]+/g, '_').slice(0, 100);
    const stamp = Date.now();
    return `${hospitalId}/${resourceType}/${resourceId}/${stamp}-${safeName}`;
}

async function putObject({ key, buffer, contentType }) {
    if (provider === 'local') {
        const full = path.join(path.resolve(process.env.LOCAL_STORAGE_DIR || './uploads'), key);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, buffer);
        return { key, size: buffer.length, contentType };
    } 
    await client().send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
    }));
    return { key, size: buffer.length, contentType };
}

async function getObjectBuffer(key) {
    if (provider === 'local') {
        const full = path.join(path.resolve(process.env.LOCAL_STORAGE_DIR || './uploads'), key);
        if (!fs.existsSync(full)) throw new Error('File not found');
        return fs.readFileSync(full);
    }
    const res = await client().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const chunks = [];
    for await (const c of res.Body) chunks.push(c);
    return Buffer.concat(chunks);
}

async function deleteObject(key) {
    if (provider === 'local') {
        const full = path.join(path.resolve(process.env.LOCAL_STORAGE_DIR || './uploads'), key);
        if (fs.existsSync(full)) fs.unlinkSync(full);
        return;
    }
    await client().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

// Generate a short-lived signed URL.
// S3/MinIO → presigned S3 URL.
// Local → HMAC-signed URL served by our own GET /files/local/:token endpoint.
async function getSignedDownloadUrl(key, { ttlSeconds } = {}) {
    const ttl = ttlSeconds || parseInt(process.env.S3_SIGNED_URL_TTL_SECONDS || '900', 10);
    if (provider === 'local') {
        const token = jwt.sign({ key, purpose: 'file-download' }, config.jwt.accessSecret, { expiresIn: ttl });
        return { url: `/api/v1/files/local/${token}`, expiresInSeconds: ttl };
    }
    const cmd = new GetObjectCommand({ Bucket: bucket, Key: key });
    const url = await getSignedUrl(client(), cmd, { expiresIn: ttl });
    return { url, expiresInSeconds: ttl };
}

async function getSignedUploadUrl(key, contentType, { ttlSeconds } = {}) {
    if (provider === 'local') {
        // No pre-upload for local — the /upload endpoint accepts multipart directly
        return { url: null, note: 'local provider uses multipart upload' };
    }
    const { PutObjectCommand } = require('@aws-sdk/client-s3');
    const cmd = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType });
    const url = await getSignedUrl(client(), cmd, { expiresIn: ttlSeconds || 900 });
    return { url, expiresInSeconds: ttlSeconds || 900 };
}

// Deterministic hash of file content — used for dedup / integrity checks
function sha256(buffer) {
    return crypto.createHash('sha256').update(buffer).digest('hex');
}

module.exports = {
    provider, bucket,
    ensureBucket, putObject, getObjectBuffer, deleteObject,
    getSignedDownloadUrl, getSignedUploadUrl, buildKey, sha256,
};