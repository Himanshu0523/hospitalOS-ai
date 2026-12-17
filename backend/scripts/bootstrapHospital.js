
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const Hospital = require('../src/modules/hospitals/hospital.model');

async function run() {
  await connectDB();
  const code = (process.argv[2] || 'HOSP001').toUpperCase();
  const name = process.argv[3] || 'Demo Hospital';

  let h = await Hospital.findOne({ code });
  if (h) {
    console.log('Hospital exists:', h.code, h.name, h._id.toString());
  } else {
    h = await Hospital.create({ name, code, bedCapacity: 100, status: 'active' });
    console.log('Hospital created:', h.code, h.name, h._id.toString());
  }
  await disconnectDB();
}
run().catch((e) => { console.error(e); process.exit(1); });