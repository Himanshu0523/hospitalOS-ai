const mongoose = require('mongoose');

const ambulanceTripSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        ambulanceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ambulance', required: true },
        tripNumber: { type: String, required: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
        emergencyCaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmergencyCase' },
        tripType: { type: String, enum: ['pickup','drop','transfer'], default: 'pickup' },
        pickupAddress: String,
        dropAddress: String,
        requestedAt: { type: Date, default: Date.now },
        dispatchedAt: Date,
        pickedUpAt: Date,
        completedAt: Date,
        status: { type: String, enum: ['requested','dispatched','en_route','picked_up','completed','cancelled'], default: 'requested', index: true },
        distanceKm: Number,
        notes: String,
    },
    { timestamps: true }
);
ambulanceTripSchema.index({ hospitalId: 1, tripNumber: 1 }, { unique: true });

module.exports = mongoose.model('AmbulanceTrip', ambulanceTripSchema);