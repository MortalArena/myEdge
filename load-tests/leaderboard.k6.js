import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 100 },
    { duration: '3m', target: 500 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<300'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const res = http.get(`${BASE}/api/leaderboard/traders?limit=50&page=1&sortBy=masterPMI`);
  check(res, {
    'status 200': (r) => r.status === 200,
    'has entries': (r) => JSON.parse(r.body).entries !== undefined,
  });
  sleep(1);
}
