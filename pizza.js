import http from 'k6/http';
import { check, sleep } from 'k6';
import { workload } from './profiles.js';

export const options = {
  ...workload,
  maxRedirects: 0,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{status:200}': ['p(95)<500'],
    checks: ['rate>0.99'],
    http_reqs: ['count>0'],
  },
};

function valid(response) {
  if (response.status !== 200) return false;
  try {
    const pizza = response.json('pizza');
    return typeof pizza.name === 'string' && pizza.name.trim().length > 0 &&
      Array.isArray(pizza.ingredients) && pizza.ingredients.length > 0 &&
      pizza.ingredients.every(item => item.vegetarian === true);
  } catch {
    return false;
  }
}

export default function () {
  const response = http.post('http://127.0.0.1:3333/api/pizza',
    JSON.stringify({ mustBeVegetarian: true }), {
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'token abcdef0123456789', // QuickPizza public demo token
      },
      timeout: '3s',
    });
  check(response, { 'valid vegetarian recommendation': valid });
  sleep(0.2);
}
