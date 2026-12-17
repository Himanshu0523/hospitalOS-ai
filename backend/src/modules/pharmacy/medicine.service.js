
const Medicine = require('./medicine.model');
const { NotFoundError, ConflictError, ValidationError } = require('../../shared/errors');

async function create(hospitalId, data, actorId) {
    try {
        return await Medicine.create({ ...data, hospitalId, createdBy: actorId });
    } catch (e) {
        if (e.code === 11000) throw new ConflictError('Medicine code already exists');
        throw e;
    }
}

async function findById(hospitalId, id) {
    const m = await Medicine.findOne({ _id: id, hospitalId });
    if (!m) throw new NotFoundError('Medicine not found');
    return m;
}

async function list(hospitalId, q) {
    const filter = { hospitalId };
    if (q.search) {
        const rx = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ name: rx }, { code: rx }, { genericName: rx }];
    }
    if (q.lowStock) filter.$expr = { $lte: ['$stock', '$reorderLevel'] };
    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
        Medicine.find(filter).sort({ name: 1 }).skip(skip).limit(q.limit).lean(),
        Medicine.countDocuments(filter),
    ]);
    return { items, total, page: q.page, limit: q.limit };
}

async function adjustStock(hospitalId, id, { delta, reason, batchNumber, expiryDate }, actorId) {
    const m = await Medicine.findOne({ _id: id, hospitalId });
    if (!m) throw new NotFoundError('Medicine not found');

    const newStock = m.stock + delta;
    if (newStock < 0) throw new ValidationError('Insufficient stock');

    // Update batch (if provided) — batch tracking is best-effort at MVP level
    if (batchNumber) {
        const batch = m.batches.find(b => b.batchNumber === batchNumber);
        if (batch) {
            batch.quantity = Math.max(0, batch.quantity + delta);
        } else if (delta > 0) {
            m.batches.push({
                batchNumber,
                quantity: delta,
                expiryDate: expiryDate || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
            });
        }
    }

    m.stock = newStock;
    m.updatedBy = actorId;
    await m.save();
    return m;
}

module.exports = { create, findById, list, adjustStock };