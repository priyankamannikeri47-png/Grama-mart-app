import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  stages: [
    { duration: '2m', target: 25 },
    { duration: '30m', target: 25 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<350', 'p(99)<700'],
    http_req_failed: ['rate<0.005'],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/api/health`, { tags: { endpoint: 'health' } });
  check(res, {
    'soak health 200': (r) => r.status === 200,
  });
  sleep(1);
}
