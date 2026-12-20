// scripts/runEvaluationBatch.js
// Runs the dataset through the AI service and records evaluations.
// Requires: AI service running + a valid user token (or auto-login).

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { connectDB, disconnectDB } = require('../src/config/database');
const Hospital = require('../src/modules/hospitals/hospital.model');
const User = require('../src/modules/users/user.model');
const evalService = require('../src/modules/ai/aiEvaluation.service');

const AI_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
const API_URL = process.env.SELF_API_URL || `http://127.0.0.1:${process.env.PORT || 5000}${process.env.API_PREFIX || '/api/v1'}`;

async function login(email, password, hospitalCode) {
  const resp = await axios.post(`${API_URL}/auth/login`, { email, password, hospitalCode });
  return resp.data.data.accessToken;
}

async function run() {
  const [hospitalCode, email, password] = process.argv.slice(2);
  if (!hospitalCode || !email || !password) {
    console.log('Usage: node scripts/runEvaluationBatch.js <hospitalCode> <email> <password>');
    process.exit(1);
  }

  await connectDB();
  const hospital = await Hospital.findOne({ code: hospitalCode.toUpperCase() });
  if (!hospital) { console.error('Hospital not found'); process.exit(1); }

  const token = await login(email, password, hospitalCode);
  const dataset = JSON.parse(fs.readFileSync(path.join(__dirname, 'evalDataset.json'), 'utf8'));

  let passed = 0, failed = 0;
  for (const item of dataset) {
    try {
      const resp = await axios.post(`${AI_URL}/agents/${item.agentName.replace('_agent','')}`, {
        message: item.input,
        user_token: token,
      }, { timeout: 30000 });

      const output = resp.data?.result || resp.data;

      // Auto-evaluate
      const auto = evalService.autoEvaluate({ output });
      await evalService.recordEvaluation(hospital._id, {
        agentName: item.agentName,
        score: auto.score, overall: auto.overall, flags: auto.flags,
        criteria: auto.criteria, evaluatorType: 'auto',
        notes: item.id,
      });

      if (auto.overall === 'pass') { passed++; console.log(`✅ ${item.id}`); }
      else { failed++; console.log(`⚠️  ${item.id} — ${auto.flags.join(', ')}`); }
    } catch (e) {
      failed++;
      await evalService.recordEvaluation(hospital._id, {
        agentName: item.agentName,
        score: 0, overall: 'fail', flags: ['agent_call_failed'],
        evaluatorType: 'auto', notes: `${item.id} — ${e.message}`,
      });
      console.log(`❌ ${item.id} — ${e.message}`);
    }
  }

  console.log(`\nPassed: ${passed}, Failed: ${failed}, Total: ${dataset.length}`);
  await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });