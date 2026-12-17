// src/shared/constants/permissions.js
// Central permission registry. Format: "resource:action"

const PERMISSIONS = {
    // Patients
    PATIENT_READ: 'patient:read',
    PATIENT_CREATE: 'patient:create',
    PATIENT_UPDATE: 'patient:update',
    PATIENT_DELETE: 'patient:delete',

    // Appointments
    APPOINTMENT_READ: 'appointment:read',
    APPOINTMENT_CREATE: 'appointment:create',
    APPOINTMENT_UPDATE: 'appointment:update',
    APPOINTMENT_CANCEL: 'appointment:cancel',

    // Doctors
    DOCTOR_READ: 'doctor:read',
    DOCTOR_CREATE: 'doctor:create',
    DOCTOR_UPDATE: 'doctor:update',

    // Medical Records
    MEDICAL_RECORD_READ: 'medical_record:read',
    MEDICAL_RECORD_CREATE: 'medical_record:create',
    MEDICAL_RECORD_UPDATE: 'medical_record:update',

    // Prescriptions
    PRESCRIPTION_READ: 'prescription:read',
    PRESCRIPTION_CREATE: 'prescription:create',
    PRESCRIPTION_APPROVE: 'prescription:approve',

    // Laboratory
    LAB_ORDER_READ: 'lab_order:read',
    LAB_ORDER_CREATE: 'lab_order:create',
    LAB_RESULT_READ: 'lab_result:read',
    LAB_RESULT_CREATE: 'lab_result:create',
    LAB_RESULT_VERIFY: 'lab_result:verify',

    // Pharmacy
    PHARMACY_READ: 'pharmacy:read',
    PHARMACY_DISPENSE: 'pharmacy:dispense',
    PHARMACY_STOCK_MANAGE: 'pharmacy:stock_manage',

    // Billing
    BILLING_READ: 'billing:read',
    BILLING_CREATE: 'billing:create',
    BILLING_REFUND: 'billing:refund',

    // Admissions
    ADMISSION_READ: 'admission:read',
    ADMISSION_CREATE: 'admission:create',
    ADMISSION_DISCHARGE: 'admission:discharge',

    // Staff
    STAFF_MANAGE: 'staff:manage',
    STAFF_READ: 'staff:read',

    // Audit
    AUDIT_READ: 'audit:read',

    // Admin
    HOSPITAL_MANAGE: 'hospital:manage',
    DEPARTMENT_MANAGE: 'department:manage',
    ROLE_MANAGE: 'role:manage',
};

module.exports = PERMISSIONS;