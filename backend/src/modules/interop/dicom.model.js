
// Metadata about a DICOM study, not the DICOM binary itself.
// Binary files live in MinIO/S3 via the Document model — this links metadata
// to a study/order for external lookup.

const mongoose = require('mongoose');

const dicomStudySchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        radiologyOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'RadiologyOrder' },
        studyInstanceUID: { type: String, required: true, index: true },   // 0020,000D
        seriesInstanceUID: { type: String },                              // 0020,000E
        accessionNumber: String,                                          // 0008,0050
        modality: String,                                                 // 0008,0060 — CT, MR, US, CR, DX
        bodyPart: String,
        studyDate: Date,
        description: String,
        numberOfSeries: Number,
        numberOfInstances: Number,
        pacsUrl: String,                    // URL to view in PACS (e.g. Orthanc)
        previewDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
        dicomDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    },
    { timestamps: true }
);

dicomStudySchema.index({ hospitalId: 1, patientId: 1, studyDate: -1 });
dicomStudySchema.index({ hospitalId: 1, studyInstanceUID: 1 }, { unique: true });

module.exports = mongoose.model('DicomStudy', dicomStudySchema);