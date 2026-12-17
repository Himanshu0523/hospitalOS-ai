const mongoose = require('mongoose');
const { supportsTransactions } = require('../../config/transactionSupport');

async function withTransaction(fn, { requireAtomic = false } = {}) {
    if (!supportsTransactions()) {
        if (requireAtomic) {
            throw new Error('Transactions required for this operation but MongoDB is standalone. Enable a replica set.');
        }
        return fn(undefined);
    }

    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        const result = await fn(session);
        await session.commitTransaction();
        return result;
    } catch (e) {
        await session.abortTransaction();
        throw e;
    } finally {
        session.endSession();
    }
}

module.exports = withTransaction;
