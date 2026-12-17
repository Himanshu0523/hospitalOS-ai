require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const Hospital = require('../src/modules/hospitals/hospital.model');
const Role = require('../src/modules/roles/role.model');
const PERMISSIONS = require('../src/shared/constants/permissions');
const ROLES = require('../src/shared/constants/roles');

const P = PERMISSIONS;
const roleMap = {
  [ROLES.SUPER_ADMIN]: Object.values(P),
  [ROLES.HOSPITAL_ADMIN]: [
    P.PATIENT_READ, P.PATIENT_CREATE, P.PATIENT_UPDATE,
    P.APPOINTMENT_READ, P.APPOINTMENT_CREATE, P.APPOINTMENT_UPDATE, P.APPOINTMENT_CANCEL,
    P.DOCTOR_READ, P.DOCTOR_CREATE, P.DOCTOR_UPDATE,
    P.BILLING_READ, P.BILLING_CREATE,
    P.STAFF_MANAGE, P.STAFF_READ, P.AUDIT_READ,
    P.HOSPITAL_MANAGE, P.DEPARTMENT_MANAGE, P.ROLE_MANAGE,
  ],
  [ROLES.DOCTOR]: [
    P.PATIENT_READ, P.APPOINTMENT_READ, P.APPOINTMENT_UPDATE,
    P.MEDICAL_RECORD_READ, P.MEDICAL_RECORD_CREATE, P.MEDICAL_RECORD_UPDATE,
    P.PRESCRIPTION_READ, P.PRESCRIPTION_CREATE,
    P.LAB_ORDER_READ, P.LAB_ORDER_CREATE, P.LAB_RESULT_READ,
    P.ADMISSION_READ, P.BILLING_READ,
  ],
  [ROLES.NURSE]: [
    P.PATIENT_READ, P.APPOINTMENT_READ, P.MEDICAL_RECORD_READ, P.MEDICAL_RECORD_CREATE,
    P.LAB_ORDER_READ, P.LAB_RESULT_READ, P.ADMISSION_READ, P.ADMISSION_CREATE,
  ],
  [ROLES.RECEPTIONIST]: [
    P.PATIENT_READ, P.PATIENT_CREATE, P.PATIENT_UPDATE,
    P.APPOINTMENT_READ, P.APPOINTMENT_CREATE, P.APPOINTMENT_UPDATE, P.APPOINTMENT_CANCEL,
    P.BILLING_READ, P.BILLING_CREATE,
  ],
  [ROLES.PATIENT]: [P.PATIENT_READ, P.APPOINTMENT_READ, P.APPOINTMENT_CREATE, P.BILLING_READ],
};

async function run() {
  await connectDB();
  const hospitals = await Hospital.find({ status: 'active' });
  if (!hospitals.length) {
    console.log('[seedRoles] No hospitals found. Run createSuperAdmin.js first.');
    await disconnectDB();
    return;
  }
  for (const h of hospitals) {
    for (const [name, perms] of Object.entries(roleMap)) {
      await Role.findOneAndUpdate(
        { hospitalId: h._id, name },
        {
          hospitalId: h._id,
          name,
          displayName: name.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
          permissions: perms,
          isSystem: true,
        },
        { upsert: true }
      );
    }
    console.log(`[seedRoles] Roles seeded for hospital: ${h.code} (${h.name})`);
  }
  await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });
