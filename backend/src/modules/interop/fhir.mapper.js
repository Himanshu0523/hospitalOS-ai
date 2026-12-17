
// Maps internal Mongo docs → FHIR R4 resource JSON.
// Read-only — this is a facade for external systems, not a full FHIR server.

const config = require('../../config/env');

function patientToFhir(p) {
    if (!p) return null;
    return {
        resourceType: 'Patient',
        id: p._id.toString(),
        identifier: [{ system: 'urn:hospitalos:mrn', value: p.mrn }],
        active: p.status === 'active',
        name: [{ use: 'official', family: p.lastName, given: [p.firstName] }],
        gender: p.gender,
        birthDate: p.dateOfBirth ? new Date(p.dateOfBirth).toISOString().slice(0, 10) : undefined,
        telecom: [
            p.phone ? { system: 'phone', value: p.phone } : null,
            p.email ? { system: 'email', value: p.email } : null,
        ].filter(Boolean),
        address: p.address?.line1 ? [{
            line: [p.address.line1, p.address.line2].filter(Boolean),
            city: p.address.city, state: p.address.state, postalCode: p.address.pincode,
        }] : undefined,
        meta: { lastUpdated: p.updatedAt, versionId: '1' },
    };
}

function encounterToFhir(e) {
    if (!e) return null;
    return {
        resourceType: 'Encounter',
        id: e._id.toString(),
        status: e.status === 'signed' ? 'finished' : 'in-progress',
        class: { code: e.encounterType === 'ipd' ? 'IMP' : e.encounterType === 'emergency' ? 'EMER' : 'AMB' },
        subject: { reference: `Patient/${e.patientId}` },
        participant: [{ individual: { reference: `Practitioner/${e.doctorId}` } }],
        period: { start: e.createdAt },
        reasonCode: e.chiefComplaint ? [{ text: e.chiefComplaint }] : undefined,
        diagnosis: (e.diagnosis || []).map((d) => ({
            condition: { display: d.description, coding: d.code ? [{ system: 'http://hl7.org/fhir/sid/icd-10', code: d.code }] : undefined },
            rank: 1,
        })),
        meta: { lastUpdated: e.updatedAt, versionId: '1' },
    };
}

function labResultToObservation(o) {
    if (!o) return null;
    return {
        resourceType: 'Observation',
        id: o._id.toString(),
        status: o.status === 'verified' ? 'final' : 'preliminary',
        category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory' }] }],
        code: { text: (o.tests || []).map((t) => t.name).join(', ') },
        subject: { reference: `Patient/${o.patientId}` },
        performer: [{ reference: `Practitioner/${o.doctorId}` }],
        effectiveDateTime: o.updatedAt,
        component: (o.results || []).map((r) => ({
            code: { text: r.code },
            valueQuantity: r.value != null ? { value: Number(r.value), unit: r.unit } : undefined,
            interpretation: r.flag ? [{ coding: [{ code: r.flag }] }] : undefined,
            referenceRange: r.referenceRange ? [{ text: r.referenceRange }] : undefined,
        })),
        meta: { lastUpdated: o.updatedAt, versionId: '1' },
    };
}

function bundle(resources) {
    return {
        resourceType: 'Bundle',
        type: 'searchset',
        total: resources.length,
        entry: resources.filter(Boolean).map((r) => ({ resource: r })),
    };
}

module.exports = { patientToFhir, encounterToFhir, labResultToObservation, bundle };