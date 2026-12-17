// tests/load/basic-load.js — run: k6 run tests/load/basic-load.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 20 },    // ramp to 20 VUs
    { duration: '2m',  target: 20 },    // steady state
    { duration: '30s', target: 50 },    // spike
    { duration: '30s', target: 0 },     // ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],       // 95% < 500ms
    http_req_failed: ['rate<0.02'],          // <2% failures
    checks: ['rate>0.98'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:5000/api/v1';
const EMAIL = __ENV.TEST_EMAIL || 'admin@demo.test';
const PASSWORD = __ENV.TEST_PASSWORD || 'Admin@12345';
const HOSPITAL = __ENV.TEST_HOSPITAL || 'HOSP001';

export function setup() {
  const res = http.post(`${BASE}/auth/login`, JSON.stringify({
    email: EMAIL, password: PASSWORD, hospitalCode: HOSPITAL,
  }), { headers: { 'Content-Type': 'application/json' } });
  if (res.status !== 200) throw new Error(`Login failed: ${res.body}`);
  return { token: res.json('data.accessToken') };
}

export default function (data) {
  const h = { headers: { Authorization: `Bearer ${data.token}` } };

  // Mix of read endpoints
  const responses = http.batch([
    ['GET', `${BASE}/patients?limit=10`, null, h],
    ['GET', `${BASE}/appointments?limit=10`, null, h],
    ['GET', `${BASE}/invoices?limit=10`, null, h],
    ['GET', `${BASE}/notifications?limit=10`, null, h],
    ['GET', `${BASE}/analytics/overview`, null, h],
  ]);

  responses.forEach((r) => {
    check(r, {
      'status 200': (x) => x.status === 200,
      'body has success': (x) => Boolean(x.body && x.body.includes('"success":true')),
    });
  });

  sleep(1);
}
