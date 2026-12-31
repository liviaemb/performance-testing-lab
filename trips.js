import http from 'k6/http';
import { check, sleep } from 'k6';

import { workload } from "./profiles.js";

export const options = {
  ...workload,
  maxRedirects: 0,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{status:200}': ['p(95)<150'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const response = http.get('http://127.0.0.1:8787/trips/42', { timeout: '2s' });
  check(response, {
    'correct trip': r => r.status === 200 && r.json('id') === 42 &&
      r.json('destination') === 'Recife',
  });
  sleep(0.2);
}
