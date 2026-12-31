import http from 'k6/http';
import { check, sleep } from 'k6';

const ramp = (...steps) => ({
  vus: 1,
  stages: steps.map(([duration, target]) => ({ duration, target })),
});
const profiles = {
  smoke: { vus: 1, duration: '10s' },
  load: ramp(['10s', 4], ['30s', 4], ['5s', 1]),
  stress: ramp(['15s', 4], ['15s', 12], ['15s', 24], ['15s', 1]),
  spike: ramp(['10s', 2], ['1s', 24], ['10s', 24], ['1s', 2], ['15s', 2]),
  soak: { vus: 3, duration: '30m' },
};
const profile = __ENV.PROFILE || 'smoke';
if (!Object.keys(profiles).includes(profile)) throw new Error('Unknown profile');

export const options = {
  ...profiles[profile],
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
