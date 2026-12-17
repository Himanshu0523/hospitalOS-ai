const mongoose = require('mongoose');

const permissionSchema = new mongoose.Schema(
    {
        key: { type: String, required: true, unique: true }, // e.g. "patient:read"
        resource: { type: String, required: true },          // e.g. "patient"
        action: { type: String, required: true },            // e.g. "read"
        description: String,
    },
    { timestamps: true }
);


permissionSchema.index({ resource: 1, action: 1 });

module.exports = mongoose.model('Permission', permissionSchema);
