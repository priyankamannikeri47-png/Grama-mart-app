import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  stages: [
    { duration: '30s', target: 15 },
    { duration: '1m', target: 15 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    'http_req_duration{endpoint:health}': ['p(95)<200', 'p(99)<500'],
    'http_req_duration{endpoint:home}': ['p(95)<800', 'p(99)<1500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const healthRes = http.get(`${BASE_URL}/api/health`, {
    tags: { endpoint: 'health' },
  });
  check(healthRes, {
    'health status 200': (r) => r.status === 200,
    'health returns json ok': (r) => r.json('status') === 'ok',
    'nosniff header present': (r) => r.headers['X-Content-Type-Options'] === 'nosniff',
  });

  const homeRes = http.get(`${BASE_URL}/`, {
    tags: { endpoint: 'home' },
  });
  check(homeRes, {
    'home status 200': (r) => r.status === 200,
  });

  sleep(0.5);
}
