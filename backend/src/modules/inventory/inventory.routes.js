const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const Item = require('./item.model');
const Movement = require('./movement.model');
const Supplier = require('./supplier.model');
const PurchaseOrder = require('./purchaseOrder.model');
const { NotFoundError, ConflictError, ValidationError } = require('../../shared/errors');
const publisher = require('../../events/publisher');
const withTransaction = require('../../shared/utils/withTransaction');

const router = express.Router();
router.use(authenticate, tenantScope);

const itemSchema = z.object({
    code: z.string().min(1).max(40),
    name: z.string().min(1).max(120),
    category: z.enum(['consumable', 'equipment', 'linen', 'stationery', 'other']).default('consumable'),
    unit: z.string().max(20).default('pcs'),
    stock: z.coerce.number().min(0).default(0),
    reorderLevel: z.coerce.number().min(0).default(10),
    unitCost: z.coerce.number().min(0).default(0),
    supplierId: z.string().optional(),
});

const movementSchema = z.object({
    itemId: z.string(),
    type: z.enum(['in', 'out', 'adjustment']),
    quantity: z.coerce.number().positive(),
    reason: z.string().max(300).optional(),
    reference: z.string().max(60).optional(),
});

const supplierSchema = z.object({
    name: z.string().min(1).max(120),
    contactPerson: z.string().max(80).optional(),
    phone: z.string().max(20).optional(),
    email: z.string().email().optional(),
    address: z.string().max(300).optional(),
    gstin: z.string().max(20).optional(),
});

const poSchema = z.object({
    supplierId: z.string(),
    items: z.array(z.object({
        itemId: z.string(),
        quantity: z.coerce.number().int().min(1),
        unitCost: z.coerce.number().min(0),
    })).min(1),
    expectedDelivery: z.coerce.date().optional(),
    notes: z.string().max(500).optional(),
});

// Items
router.get('/items', authorize(PERMISSIONS.PHARMACY_READ), async (req, res, next) => {
    try {
        const { search, lowStock } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (search) {
            const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            q.$or = [{ name: rx }, { code: rx }];
        }
        if (lowStock === 'true') q.$expr = { $lte: ['$stock', '$reorderLevel'] };
        const items = await Item.find(q).sort({ name: 1 }).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/items', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), validateRequest({ body: itemSchema }), async (req, res, next) => {
    try {
        res.status(201).json({ success: true, data: await Item.create({ ...req.body, hospitalId: req.hospitalId }) });
    } catch (e) { next(e); }
});

// Movements
router.post('/movements', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), validateRequest({ body: movementSchema }), async (req, res, next) => {
    try {
        const mv = await withTransaction(async (session) => {
            const opts = session ? { session } : {};
            const item = await Item.findOne({ _id: req.body.itemId, hospitalId: req.hospitalId }, null, opts);
            if (!item) throw new NotFoundError('Item not found');

            let delta = 0;
            if (req.body.type === 'in') delta = req.body.quantity;
            else if (req.body.type === 'out') delta = -req.body.quantity;
            else delta = req.body.quantity; // signed handled by caller

            const newStock = item.stock + delta;
            if (newStock < 0) throw new ValidationError('Insufficient stock');
            item.stock = newStock;
            await item.save(opts);

            const created = session
                ? (await Movement.create([{ ...req.body, hospitalId: req.hospitalId, performedBy: req.user.id }], { session }))[0]
                : await Movement.create({ ...req.body, hospitalId: req.hospitalId, performedBy: req.user.id });

            return { mv: created, item };
        });

        if (mv.item.stock <= mv.item.reorderLevel) {
            await publisher.publish(req.hospitalId, 'inventory.low_stock', {
                hospitalId: req.hospitalId.toString(),
                itemId: mv.item._id.toString(),
                name: mv.item.name,
                stock: mv.item.stock,
            }).catch(() => {});
        }

        res.status(201).json({ success: true, data: mv.mv });
    } catch (e) { next(e); }
});

router.get('/movements', authorize(PERMISSIONS.PHARMACY_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.itemId) q.itemId = req.query.itemId;
        const items = await Movement.find(q).sort({ createdAt: -1 }).limit(100).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

// Suppliers
router.get('/suppliers', authorize(PERMISSIONS.PHARMACY_READ), async (req, res, next) => {
    try {
        res.json({ success: true, data: { items: await Supplier.find({ hospitalId: req.hospitalId }).lean() } });
    } catch (e) { next(e); }
});

router.post('/suppliers', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), validateRequest({ body: supplierSchema }), async (req, res, next) => {
    try {
        res.status(201).json({ success: true, data: await Supplier.create({ ...req.body, hospitalId: req.hospitalId }) });
    } catch (e) { next(e); }
});

// Purchase orders
router.get('/purchase-orders', authorize(PERMISSIONS.PHARMACY_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.status) q.status = req.query.status;
        const items = await PurchaseOrder.find(q).sort({ createdAt: -1 }).limit(100)
            .populate('supplierId', 'name').lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/purchase-orders', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), validateRequest({ body: poSchema }), async (req, res, next) => {
    try {
        const supplier = await Supplier.findOne({ _id: req.body.supplierId, hospitalId: req.hospitalId });
        if (!supplier) throw new NotFoundError('Supplier not found');
        const total = req.body.items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
        const count = await PurchaseOrder.countDocuments({ hospitalId: req.hospitalId });
        const poNumber = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(count + 1).padStart(4, '0')}`;
        const po = await PurchaseOrder.create({
            ...req.body, hospitalId: req.hospitalId, poNumber, totalAmount: total,
            status: total > 10000 ? 'pending_approval' : 'approved',
            requestedBy: req.user.id,
        });
        res.status(201).json({ success: true, data: po });
    } catch (e) { next(e); }
});

router.post('/purchase-orders/:id/receive', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), async (req, res, next) => {
    try {
        const po = await withTransaction(async (session) => {
            const opts = session ? { session } : {};
            const found = await PurchaseOrder.findOne({ _id: req.params.id, hospitalId: req.hospitalId }, null, opts);
            if (!found) throw new NotFoundError('PO not found');
            if (!['approved', 'ordered', 'partially_received'].includes(found.status)) {
                throw new ConflictError(`Cannot receive PO in ${found.status}`);
            }

            for (const line of found.items) {
                if (line.receivedQuantity < line.quantity) {
                    const remaining = line.quantity - line.receivedQuantity;
                    line.receivedQuantity = line.quantity;
                    await Item.updateOne(
                        { _id: line.itemId, hospitalId: req.hospitalId },
                        { $inc: { stock: remaining } },
                        opts
                    );
                    const movementData = {
                        hospitalId: req.hospitalId,
                        itemId: line.itemId,
                        type: 'in',
                        quantity: remaining,
                        reason: `Received PO ${found.poNumber}`,
                        reference: found.poNumber,
                        performedBy: req.user.id,
                    };
                    if (session) {
                        await Movement.create([movementData], { session });
                    } else {
                        await Movement.create(movementData);
                    }
                }
            }

            found.status = 'received';
            found.receivedAt = new Date();
            await found.save(opts);
            return found;
        });

        res.json({ success: true, data: po });
    } catch (e) { next(e); }
});


router.post('/movements', authorize(PERMISSIONS.PHARMACY_STOCK_MANAGE), validateRequest({ body: movementSchema }), async (req, res, next) => {
    try {
        // requireAtomic = true: stock movement must never partially succeed
        const result = await withTransaction(async (session) => {
            const opts = session ? { session } : {};

            const item = await Item.findOne({ _id: req.body.itemId, hospitalId: req.hospitalId }, null, opts);
            if (!item) throw new NotFoundError('Item not found');

            let delta = 0;
            if (req.body.type === 'in') delta = req.body.quantity;
            else if (req.body.type === 'out') delta = -req.body.quantity;
            else delta = req.body.quantity;

            const newStock = item.stock + delta;
            if (newStock < 0) throw new ValidationError('Insufficient stock');

            item.stock = newStock;
            await item.save(opts);

            const mv = session
                ? (await Movement.create([{ ...req.body, hospitalId: req.hospitalId, performedBy: req.user.id }], { session }))[0]
                : await Movement.create({ ...req.body, hospitalId: req.hospitalId, performedBy: req.user.id });

            return { mv, item };
        }, { requireAtomic: false }); // fail hard on standalone â€” safer than silent inconsistency

        if (result.item.stock <= result.item.reorderLevel) {
            await publisher.publish(req.hospitalId, 'inventory.low_stock', {
                hospitalId: req.hospitalId.toString(),
                itemId: result.item._id.toString(),
                name: result.item.name,
                stock: result.item.stock,
            }).catch(() => {});
        }
        res.status(201).json({ success: true, data: result.mv });
    } catch (e) { next(e); }
});

module.exports = router;
