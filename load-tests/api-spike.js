import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  scenarios: {
    baseline_and_spike: {
      executor: 'ramping-vus',
      startVUs: 5,
      stages: [
        { duration: '20s', target: 5 },   // baseline
        { duration: '15s', target: 60 },  // spike surge
        { duration: '30s', target: 60 },  // sustain spike
        { duration: '15s', target: 5 },   // drop back
        { duration: '30s', target: 5 },   // recovery window (asserted below)
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.02'],
    'http_req_duration{phase:recovery}': ['p(95)<300'],
  },
};

export default function () {
  // Tag post-spike window as phase:recovery so recovery is asserted, not just commented
  const elapsedSec = __ITER * 0.5;
  const phase = elapsedSec >= 80 ? 'recovery' : elapsedSec >= 20 && elapsedSec < 65 ? 'spike' : 'baseline';

  const res = http.get(`${BASE_URL}/api/health`, {
    tags: { phase },
  });
  check(res, {
    'health stays 200 during spike/recovery': (r) => r.status === 200,
  });

  sleep(0.5);
}
