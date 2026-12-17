
// Generates PDFs in-memory using pdfkit. Returns Buffer.
// Each generator is pure — no DB writes. Caller decides what to do with the buffer.

const PDFDocument = require('pdfkit');

function bufferFromDoc(doc) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
        doc.end();
    });
}

function header(doc, title) {
    doc.fontSize(20).text('HospitalOS', { align: 'left' });
    doc.moveDown(0.2);
    doc.fontSize(14).text(title);
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.8);
}

function footer(doc) {
    doc.fontSize(9).fillColor('#888')
        .text(`Generated ${new Date().toISOString()}`, 50, doc.page.height - 40, { align: 'left' });
    doc.fillColor('#000');
}

//  Invoice 
async function generateInvoicePDF({ hospital, patient, invoice }) {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    header(doc, `Invoice ${invoice.invoiceNumber}`);

    doc.fontSize(11);
    doc.text(`Patient: ${patient?.firstName || ''} ${patient?.lastName || ''} (${patient?.mrn || ''})`);
    doc.text(`Date: ${new Date(invoice.createdAt).toLocaleDateString()}`);
    doc.moveDown(1);

    doc.fontSize(12).text('Items', { underline: true });
    doc.moveDown(0.3);

    const startY = doc.y;
    doc.fontSize(10);
    doc.text('Description', 50, doc.y, { width: 250, continued: false });
    doc.text('Qty', 320, startY, { width: 50, align: 'right' });
    doc.text('Unit', 380, startY, { width: 70, align: 'right' });
    doc.text('Amount', 460, startY, { width: 90, align: 'right' });
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.3);

    for (const it of invoice.items) {
        const y = doc.y;
        doc.text(it.description, 50, y, { width: 250 });
        doc.text(String(it.quantity), 320, y, { width: 50, align: 'right' });
        doc.text(it.unitPrice.toFixed(2), 380, y, { width: 70, align: 'right' });
        doc.text(it.amount.toFixed(2), 460, y, { width: 90, align: 'right' });
        doc.moveDown(0.3);
    }
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.5);

    doc.text(`Subtotal: ${invoice.subtotal.toFixed(2)}`, { align: 'right' });
    if (invoice.discount) doc.text(`Discount: -${invoice.discount.toFixed(2)}`, { align: 'right' });
    if (invoice.tax) doc.text(`Tax: ${invoice.tax.toFixed(2)}`, { align: 'right' });
    doc.fontSize(13).text(`Total: ${invoice.total.toFixed(2)}`, { align: 'right' });
    doc.fontSize(11).text(`Paid: ${invoice.amountPaid.toFixed(2)}`, { align: 'right' });
    doc.text(`Balance: ${invoice.balance.toFixed(2)}`, { align: 'right' });

    footer(doc);
    return bufferFromDoc(doc);
}

//  Prescription 
async function generatePrescriptionPDF({ patient, doctor, prescription }) {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    header(doc, 'Prescription');

    doc.fontSize(11);
    doc.text(`Patient: ${patient?.firstName || ''} ${patient?.lastName || ''} (${patient?.mrn || ''})`);
    doc.text(`Doctor: ${doctor?.name || ''}`);
    doc.text(`Date: ${new Date(prescription.createdAt).toLocaleDateString()}`);
    doc.moveDown(1);

    doc.fontSize(12).text('Medications', { underline: true });
    doc.moveDown(0.5);

    for (const item of prescription.items) {
        doc.fontSize(11).text(`• ${item.medicineName} — ${item.dosage}, ${item.frequency} for ${item.durationDays} day(s)`, { indent: 10 });
        if (item.instructions) doc.fontSize(10).fillColor('#555').text(`   ${item.instructions}`, { indent: 20 }).fillColor('#000');
        doc.moveDown(0.2);
    }

    if (prescription.notes) {
        doc.moveDown(1);
        doc.fontSize(12).text('Notes', { underline: true });
        doc.fontSize(10).text(prescription.notes);
    }

    footer(doc);
    return bufferFromDoc(doc);
}

//  Discharge summary 
async function generateDischargeSummaryPDF({ patient, doctor, admission }) {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    header(doc, 'Discharge Summary');

    doc.fontSize(11);
    doc.text(`Patient: ${patient?.firstName || ''} ${patient?.lastName || ''} (${patient?.mrn || ''})`);
    doc.text(`Admitted: ${new Date(admission.admittedAt).toLocaleString()}`);
    if (admission.dischargedAt) doc.text(`Discharged: ${new Date(admission.dischargedAt).toLocaleString()}`);
    doc.text(`Doctor: ${doctor?.name || ''}`);
    doc.moveDown(1);

    doc.fontSize(12).text('Admission Reason', { underline: true });
    doc.fontSize(10).text(admission.reason || '—');
    doc.moveDown(0.7);

    if (admission.diagnosis) {
        doc.fontSize(12).text('Diagnosis', { underline: true });
        doc.fontSize(10).text(admission.diagnosis);
        doc.moveDown(0.7);
    }

    doc.fontSize(12).text('Discharge Summary', { underline: true });
    doc.fontSize(10).text(admission.dischargeSummary || '—');
    doc.moveDown(0.7);

    doc.fontSize(12).text('Discharge Type', { underline: true });
    doc.fontSize(10).text(admission.dischargeType || '—');

    footer(doc);
    return bufferFromDoc(doc);
}

//  Lab report 
async function generateLabReportPDF({ patient, doctor, labOrder }) {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    header(doc, 'Laboratory Report');

    doc.fontSize(11);
    doc.text(`Patient: ${patient?.firstName || ''} ${patient?.lastName || ''} (${patient?.mrn || ''})`);
    doc.text(`Ordered by: ${doctor?.name || ''}`);
    doc.text(`Verified: ${labOrder.verifiedAt ? new Date(labOrder.verifiedAt).toLocaleString() : 'Pending'}`);
    doc.moveDown(1);

    doc.fontSize(12).text('Tests', { underline: true });
    doc.moveDown(0.3);
    for (const t of labOrder.tests || []) {
        doc.fontSize(11).text(`• ${t.name} (${t.code})`);
    }
    doc.moveDown(0.8);

    doc.fontSize(12).text('Results', { underline: true });
    doc.moveDown(0.3);
    for (const r of labOrder.results || []) {
        doc.fontSize(11).text(`• ${r.code}: ${r.value} ${r.unit || ''}   [${r.flag || ''}]   ref: ${r.referenceRange || '—'}`);
    }

    footer(doc);
    return bufferFromDoc(doc);
}

module.exports = {
    generateInvoicePDF, generatePrescriptionPDF, generateDischargeSummaryPDF, generateLabReportPDF,
};