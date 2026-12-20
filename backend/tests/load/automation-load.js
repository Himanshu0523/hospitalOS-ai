import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '20s', target: 10 },
    { duration: '60s', target: 10 },
    { duration: '20s', target: 25 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<800'],
    http_req_failed: ['rate<0.05'],
    checks: ['rate>0.95'],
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

  // Mix: list workflows + list executions + list conversations + dashboard
  const responses = http.batch([
    ['GET', `${BASE}/automation/workflows?limit=10`, null, h],
    ['GET', `${BASE}/ai/dashboard/overview`, null, h],
    ['GET', `${BASE}/ai/conversations?limit=10`, null, h],
    ['GET', `${BASE}/ai/dashboard/agent-runs/stats`, null, h],
  ]);

  responses.forEach((r) => {
    check(r, {
      '2xx': (x) => x.status >= 200 && x.status < 300,
      'has success': (x) => x.body.includes('"success":true'),
    });
  });

  sleep(1);
}