
const Document = require('./document.model');
const storage = require('../../config/storage');
const { validateFile } = require('../../shared/utils/fileValidation');
const { NotFoundError, ValidationError, ForbiddenError } = require('../../shared/errors');

async function upload(hospitalId, actorId, { resourceType, resourceId, category, file, notes, tags }) {
    if (!file?.buffer) throw new ValidationError('No file uploaded');

    // Validate content
    try {
        validateFile(file.buffer, file.mimetype, category || 'default');
    } catch (e) {
        throw new ValidationError(e.message);
    }

    // If a document already exists for this (resourceType, resourceId, category), we create a new version
    const previous = await Document.findOne({
        hospitalId, resourceType, resourceId: resourceId || null,
        category: category || 'other', isLatest: true, isDeleted: false,
    });

    const key = storage.buildKey(hospitalId, resourceType, resourceId || 'unassigned', file.originalname);
    await storage.putObject({ key, buffer: file.buffer, contentType: file.mimetype });

    const created = await Document.create({
        hospitalId,
        resourceType,
        resourceId: resourceId || null,
        category: category || 'other',
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.buffer.length,
        storageKey: key,
        sha256: storage.sha256(file.buffer),
        version: previous ? previous.version + 1 : 1,
        isLatest: true,
        replacesId: previous ? previous._id : null,
        uploadedBy: actorId,
        notes,
        tags,
    });

    if (previous) {
        previous.isLatest = false;
        await previous.save();
    }

    return created;
}

async function list(hospitalId, { resourceType, resourceId }) {
    const q = { hospitalId, isDeleted: false };
    if (resourceType) q.resourceType = resourceType;
    if (resourceId) q.resourceId = resourceId;
    return Document.find(q).sort({ createdAt: -1 }).lean();
}

async function getOne(hospitalId, id) {
    const d = await Document.findOne({ _id: id, hospitalId, isDeleted: false });
    if (!d) throw new NotFoundError('Document not found');
    return d;
}

async function signDownload(hospitalId, id) {
    const d = await getOne(hospitalId, id);
    return {
        document: d,
        ...(await storage.getSignedDownloadUrl(d.storageKey)),
    };
}

async function softDelete(hospitalId, id, actorId) {
    const d = await getOne(hospitalId, id);
    d.isDeleted = true;
    await d.save();

    // If this was the latest, promote the previous version
    if (d.isLatest && d.replacesId) {
        await Document.updateOne({ _id: d.replacesId }, { isLatest: true });
    }
    return d;
}

// Authorization policy: you may access a document if:
//  - you're super_admin
//  - you uploaded it
//  - resourceType=patient AND you have patient:read (module handles the actual "can see patient")
// This is a coarse check; finer checks happen via resource-specific middleware.
function canAccess(user, doc) {
    if (user.roles.includes('super_admin')) return true;
    if (doc.uploadedBy.toString() === user.id) return true;
    if (doc.resourceType === 'patient' && user.permissions.includes('patient:read')) return true;
    if (user.permissions.includes('medical_record:read')) return true;
    return false;
}

module.exports = { upload, list, getOne, signDownload, softDelete, canAccess };