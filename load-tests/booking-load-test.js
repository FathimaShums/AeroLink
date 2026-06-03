import http from 'k6/http';
import { check, sleep } from 'k6';
import { randomString } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '1m', target: 20 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

const BASE_URL_AUTH = 'http://localhost:3001';
const BASE_URL_FLIGHT = 'http://localhost:3002';
const BASE_URL_BOOKING = 'http://localhost:3003';

export default function () {
  const username = `user_${__VU}_${randomString(6)}`;
  const password = 'securepassword123';

  const registerPayload = JSON.stringify({
    username: username,
    password: password,
    role: 'passenger'
  });
  const headers = { headers: { 'Content-Type': 'application/json' } };

  const registerRes = http.post(`${BASE_URL_AUTH}/auth/register`, registerPayload, headers);
  check(registerRes, {
    'registered successfully': (r) => r.status === 201 || r.status === 400,
  });

  const loginRes = http.post(`${BASE_URL_AUTH}/auth/login`, JSON.stringify({ username, password }), headers);
  const loggedIn = check(loginRes, {
    'login successful': (r) => r.status === 200,
  });

  if (!loggedIn) { sleep(1); return; }

  const token = loginRes.json().data.token;
  const authHeaders = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  };

  const flightsRes = http.get(`${BASE_URL_FLIGHT}/flights`, authHeaders);
  check(flightsRes, {
    'flights retrieved': (r) => r.status === 200,
  });

  const flights = flightsRes.json().data;
  if (flights && flights.length > 0) {
    const flightId = flights[0].flightId;
    const bookingPayload = JSON.stringify({
      flightId: flightId,
      passengerName: `Passenger ${__VU}`,
      seatCount: 1
    });
    const bookingRes = http.post(`${BASE_URL_BOOKING}/bookings`, bookingPayload, authHeaders);
    check(bookingRes, {
      'booking processed': (r) => r.status === 201 || r.status === 400,
    });
  }

  sleep(1);
}
