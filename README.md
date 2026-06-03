# AeroLink — Airline Management Platform

AeroLink is a full-stack, event-driven microservices platform for airline management. The backend is built with **Node.js, Express, AWS DynamoDB, SNS/SQS, and Docker**; the frontend is a **React + Vite + Tailwind CSS** single-page application. Together they demonstrate production-grade distributed systems patterns including the **Saga Orchestrator**, **Opossum Circuit Breakers**, **at-rest AES-256-GCM encryption**, and a **live-updating premium UI** with full **role-based access control** (passenger / staff / admin).

---

## 1. System Architecture

```
                    +------------------------------------------+
                    |        React Frontend  (Port 3000)        |
                    |   Vite Proxy → /api/* → Microservices     |
                    +------------------------------------------+
                                         |
                                         v  (HTTP via Vite Proxy)
+-----------------------------------------------------------------------------------------------+
|                                    MICROSERVICES LAYER                                        |
|                                                                                               |
|  +-----------------+  +-----------------+  +-----------------+  +------------------------+   |
|  |  Auth Service   |  | Flight Service  |  | Booking Service |  |    Payment Service     |   |
|  |   (Port 3001)   |  |   (Port 3002)   |  |   (Port 3003)   |  |      (Port 3004)       |   |
|  +--------+--------+  +--------+--------+  +--------+--------+  +-----------+------------+   |
|           |                    |                    |                        |               |
|           v                    v                    v                        v               |
|   [aerolink-users]    [aerolink-flights]   [aerolink-bookings]    [aerolink-payments]        |
|    (DynamoDB Table)    (DynamoDB Table)     (DynamoDB Table)       (DynamoDB Table/Encrypted) |
|                                                     |                                        |
+-----------------------------------------------------|----------------------------------------+
                                                      | (Publishes event on booking confirmed)
                                                      v
                                           +---------------------+
                                           | SNS: booking-confirmed|
                                           +---------------------+
                                                      | (Fan-out)
                              +-----------------------+----------------------+
                              |                       |                      |
                              v                       v                      v
                       +-----------+          +-----------+          +-----------+
                       | SQS       |          | SQS       |          | SQS       |
                       | checkin-  |          | baggage-  |          | notif-    |
                       | queue     |          | queue     |          | queue     |
                       +-----+-----+          +-----+-----+          +-----+-----+
                             |                      |                      |
                             v                      v                      v
                       +-----------+          +-----------+          +-----------+
                       | Check-in  |          |  Baggage  |          |Notification|
                       |  Service  |          |  Service  |          |  Service  |
                       |(Port 3005)|          |(Port 3006)|          |(Port 3007)|
                       +-----+-----+          +-----+-----+          +-----+-----+
                             |                      |                      |
                             v                      v                      v
                    [aerolink-checkins]    [aerolink-baggage]   [aerolink-notifications]
                     (DynamoDB Table)      (DynamoDB Table)       (DynamoDB Table)
```

### Key Distributed Patterns

1. **Saga Orchestrator (Distributed Bookings)**
   - `POST /bookings` triggers a saga: reserve seats → charge payment → commit record → publish SNS event.
   - On payment failure: **Compensating Transaction** releases reserved seats and marks booking `FAILED`.
   - `DELETE /bookings/:id` runs a full compensating saga: release seats + issue refund.

2. **Circuit Breaker (Opossum)**
   - All outbound calls from the Booking Service to Flight and Payment services are wrapped in Opossum circuit breakers, preventing cascade failures.

3. **Idempotency Protection**
   - `POST /payments` requires an `idempotencyKey`, preventing duplicate charges on retries. The payment service scans for the key and returns the existing result if matched.

4. **AES-256-GCM Encryption at Rest**
   - Payment method details are encrypted with AES-256-GCM before being written to DynamoDB. The key is configured via the `PAYMENT_ENCRYPTION_KEY` environment variable.

5. **Live Seat Sync (Frontend)**
   - The React frontend polls `GET /flights` every 3 seconds, updating `availableSeats` counters in real time across all connected clients.

6. **Role-Based Access Control (RBAC)**
   - Three roles: `passenger`, `staff`, `admin`.
   - `POST /flights` (create flight) requires `staff` or `admin` — enforced by JWT middleware on the backend.
   - `PUT /baggage/:id/status` (update baggage status) requires `staff` or `admin`.
   - The frontend enforces the same rules: staff/admin see a "Create Flight" nav link and baggage registration form; passengers do not.

7. **SQS Event-Driven Workers**
   - After a booking is confirmed, an SNS event fans out to three SQS queues. The Check-in and Baggage services poll their respective queues to pre-populate records. The Notification service logs/processes notification events.

> **Important note on Check-in flow:** The check-in service requires that a booking record already exists in `aerolink-checkins` (pre-populated by the SQS consumer from the SNS fan-out). The `POST /checkin` endpoint looks up this record and then updates it with the seat number and boarding pass. If the SQS consumer hasn't yet processed the event, check-in will return 404.

---

## 2. Complete Folder Structure

```
ecdw-2/
├── README.md                          ← This file
│
├── frontend/                          ← React + Vite + Tailwind CSS SPA
│   ├── Dockerfile                     ← Node 18 Alpine, runs Vite dev server on port 3000
│   ├── README.md                      ← Frontend-specific run instructions
│   ├── index.html                     ← HTML root with Google Fonts (Outfit, Inter)
│   ├── package.json                   ← React 18, React Router v6, Lucide Icons, Tailwind 3
│   ├── vite.config.js                 ← Dev server (0.0.0.0:3000) + /api/* proxy config
│   ├── tailwind.config.js             ← Custom aeronavy-* + aeroblue colour tokens
│   ├── postcss.config.js              ← Tailwind + Autoprefixer
│   └── src/
│       ├── index.css                  ← Tailwind directives + custom scrollbar
│       ├── main.jsx                   ← React DOM root
│       ├── App.jsx                    ← Router + JWT/role state + localStorage booking persistence
│       ├── api/
│       │   ├── auth.js                ← login / register fetch wrappers
│       │   ├── flights.js             ← getFlights / getFlightDetails / createFlight
│       │   ├── bookings.js            ← createBooking / cancelBooking / getBooking
│       │   ├── checkin.js             ← checkinPassenger(token, ...) / getCheckinDetails(token, ...)
│       │   └── baggage.js             ← getBaggage(token, ...) / registerBaggage(token, ...)
│       ├── components/
│       │   ├── Navbar.jsx             ← Sticky nav, role badge, staff/admin Create Flight link
│       │   ├── ProtectedRoute.jsx     ← Auth guard + optional requiredRole prop for RBAC
│       │   └── LoadingSpinner.jsx     ← Animated spinner
│       └── pages/
│           ├── LoginPage.jsx          ← Login + Register toggle; role passed to App on login
│           ├── FlightsPage.jsx        ← Flight cards + 3-second live seat polling
│           ├── BookingPage.jsx        ← Saga booking form + confirmation card
│           ├── MyBookingsPage.jsx     ← View & cancel bookings; shows Saga compensation
│           ├── CheckinPage.jsx        ← Generate boarding pass from bookingId + seat
│           ├── BaggagePage.jsx        ← Baggage tracking + staff/admin registration form
│           └── CreateFlightPage.jsx   ← Staff/Admin only: publish a new flight to inventory
│
├── auth-service/                      ← JWT authentication (Port 3001)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── app.js                     ← POST /auth/register, /auth/login, /auth/validate
│       ├── server.js
│       ├── config/                    ← DynamoDB client + Pino logger
│       └── middleware/                ← JWT auth (authenticateJWT) + error handler
│
├── flight-service/                    ← Flight management (Port 3002)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── app.js                     ← GET /flights, GET /flights/:id, POST /flights (staff/admin), PUT /flights/:id/seats
│       ├── server.js
│       ├── config/
│       └── middleware/                ← authenticateJWT + requireRole
│
├── booking-service/                   ← Saga Orchestrator (Port 3003)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── app.js                     ← POST /bookings, GET /bookings/:id, DELETE /bookings/:id
│       ├── server.js
│       ├── config/
│       ├── middleware/
│       └── services/
│           └── circuitBreaker.js      ← Opossum circuit breakers for Flight + Payment calls
│
├── payment-service/                   ← Payment + Refund (Port 3004)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── app.js                     ← POST /payments, POST /payments/refund
│       ├── server.js
│       ├── config/
│       ├── middleware/
│       └── utils/
│           └── crypto.js              ← AES-256-GCM encrypt/decrypt helpers
│
├── checkin-service/                   ← Check-in + Boarding Passes (Port 3005)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── app.js                     ← POST /checkin, GET /checkin/:bookingId
│       ├── server.js
│       ├── config/
│       └── middleware/
│
├── baggage-service/                   ← Baggage Tracking (Port 3006)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── app.js                     ← GET /baggage/:bookingId, POST /baggage, PUT /baggage/:id/status (staff/admin)
│       ├── server.js
│       ├── config/
│       └── middleware/                ← authenticateJWT + requireRole
│
├── notification-service/              ← SQS Event Consumer (Port 3007)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── app.js                     ← GET /health + Swagger; SQS polling runs in server.js
│       └── server.js                  ← Starts SQS polling worker on startup
│
├── infrastructure/
│   ├── docker-compose.yml             ← Full stack: LocalStack + 7 backend services + frontend
│   ├── init-aws.sh                    ← Provisions DynamoDB tables, SQS queues, SNS topics + baggage GSI
│   └── cloudformation.yml            ← AWS CloudFormation template for production deployment
│
├── load-tests/
│   └── booking-load-test.js          ← k6 load test targeting the full booking funnel
│
└── postman/
    └── AeroLink.postman_collection.json  ← Full API collection with auto-JWT extraction
```

---

## 3. Ports & Endpoints

| Service | Port | Key Endpoints | DynamoDB Table |
|---|---|---|---|
| **Frontend** | `3000` | React SPA — all pages | — |
| **Auth** | `3001` | `POST /auth/register`, `POST /auth/login`, `POST /auth/validate` | `aerolink-users` |
| **Flight** | `3002` | `GET /flights`, `GET /flights/:id`, `POST /flights` *(staff/admin)*, `PUT /flights/:id/seats` | `aerolink-flights` |
| **Booking** | `3003` | `POST /bookings`, `GET /bookings/:id`, `DELETE /bookings/:id` | `aerolink-bookings` |
| **Payment** | `3004` | `POST /payments`, `POST /payments/refund` | `aerolink-payments` |
| **Check-in** | `3005` | `POST /checkin`, `GET /checkin/:bookingId` | `aerolink-checkins` |
| **Baggage** | `3006` | `POST /baggage`, `GET /baggage/:bookingId`, `PUT /baggage/:id/status` *(staff/admin)* | `aerolink-baggage` |
| **Notification** | `3007` | Event-driven SQS poller (worker in `server.js`); `GET /health` | `aerolink-notifications` |

Every backend service exposes **Swagger/OpenAPI** documentation at its `/docs` endpoint.

---

## 4. Getting Started

### Prerequisites
- [Docker](https://www.docker.com/) & [Docker Compose](https://docs.docker.com/compose/)
- [Node.js v20+](https://nodejs.org/) — for standalone frontend dev or running tests
- [k6](https://k6.io/) — for load testing

---

### Option A: Full Stack with Docker Compose (Recommended)

Starts everything — LocalStack, all 7 backend services, and the React frontend:

```bash
cd infrastructure
docker compose up --build
```

On startup, Docker Compose launches **LocalStack**, which automatically runs `infrastructure/init-aws.sh` to provision:
- DynamoDB tables: `aerolink-users`, `aerolink-flights`, `aerolink-bookings`, `aerolink-payments`, `aerolink-checkins`, `aerolink-baggage`, `aerolink-notifications`
- GSI on `aerolink-baggage`: `bookingId-index` (enables `GET /baggage/:bookingId` queries)
- SQS queues: `checkin-queue`, `baggage-queue`, `notification-queue`
- SNS topic: `booking-confirmed` with fan-out subscriptions to all three SQS queues

**Access the app:**
- **Frontend UI:** http://localhost:3000
- Auth Service Swagger: http://localhost:3001/docs
- Flight Service Swagger: http://localhost:3002/docs
- Booking Service Swagger: http://localhost:3003/docs
- Payment Service Swagger: http://localhost:3004/docs
- Check-in Service Swagger: http://localhost:3005/docs
- Baggage Service Swagger: http://localhost:3006/docs

---

### Option B: Frontend Standalone Dev

Run only the React frontend against already-running backend services:

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

> **Note:** In standalone mode, update the proxy targets in `frontend/vite.config.js` from Docker hostnames (`http://auth-service:3001`) to `http://localhost:3001`, etc.

---

### Option C: Backend Services Only (No Frontend)

```bash
cd infrastructure
docker compose up --build localstack auth-service flight-service booking-service payment-service checkin-service baggage-service notification-service
```

---

## 5. Frontend Pages Guide

| Page | Route | Role Access | What it does |
|---|---|---|---|
| **Login / Register** | `/login` | Public | Toggle between sign-in and account creation. Role (`passenger`/`staff`/`admin`) selected at registration. JWT stored in React state — never `localStorage`. |
| **Flights** | `/flights` | All authenticated | Lists all available flights. `availableSeats` updates every 3 seconds in real time. Click "Book Now" to reserve. |
| **Book a Flight** | `/book/:flightId` | All authenticated | Saga booking form. Triggers reserve → pay → commit pipeline. Shows bookingId + total on success. Bookings are persisted to `localStorage` for post-refresh recovery. |
| **My Bookings** | `/bookings` | All authenticated | View all bookings (re-hydrated from localStorage on each login). Cancel triggers Saga compensation (seats released + payment refunded). |
| **Check-in** | `/checkin` | All authenticated | Enter bookingId + seat number to generate a boarding pass code. Requires SQS consumer to have pre-populated the check-in record. |
| **Baggage** | `/baggage` | All authenticated | Enter bookingId to see luggage items and track status through a 4-step stepper. Staff/admin additionally see a "Register Baggage" form. |
| **Create Flight** | `/create-flight` | Staff & Admin only | Publish a new flight to the system. Passengers are automatically redirected away. Form includes real-time revenue potential preview. |

---

## 6. Role-Based Access Control

| Role | Backend Permissions | Additional Frontend Features |
|---|---|---|
| `passenger` | Book, cancel, check-in, track baggage | Standard nav |
| `staff` | All passenger actions + create flights + update baggage status | "Create Flight" nav link, baggage registration form |
| `admin` | All staff actions | Same as staff |

Roles are selected at registration and encoded in the JWT. The backend enforces them via `requireRole` middleware. The frontend enforces them via the `ProtectedRoute` component's `requiredRole` prop and conditional UI rendering.

---

## 7. API Proxy Configuration (Vite)

The Vite dev server proxies all `/api/*` calls to avoid CORS:

| Frontend calls | Proxied to | Rewritten path |
|---|---|---|
| `/api/auth/*` | `http://auth-service:3001` | `/auth/*` |
| `/api/flights/*` | `http://flight-service:3002` | `/flights/*` |
| `/api/bookings/*` | `http://booking-service:3003` | `/bookings/*` |
| `/api/checkin/*` | `http://checkin-service:3005` | `/checkin/*` |
| `/api/baggage/*` | `http://baggage-service:3006` | `/baggage/*` |

---

## 8. Verification & Testing

### 8.1 Jest & Supertest Unit Tests

Each backend service has isolated test suites:

```bash
cd auth-service   # or any other service directory
npm install
npm test
```

### 8.2 Load Testing with k6

```bash
k6 run load-tests/booking-load-test.js
```

Targets the full booking funnel: register → login → book → cancel.

### 8.3 Postman Collection

Import `postman/AeroLink.postman_collection.json` into Postman.

- The **Login User** request automatically parses the returned JWT and stores it in the `{{jwt_token}}` environment variable.
- All subsequent authenticated requests use this token automatically.

---

## 9. Environment Variables

Each service reads its configuration from environment variables (set in `docker-compose.yml` for containerised runs, or `.env` files for local runs):

| Variable | Used By | Description |
|---|---|---|
| `PORT` | All services | Listening port |
| `JWT_SECRET` | Auth, Flight, Booking, Check-in, Baggage | Shared secret for JWT signing/verification |
| `AWS_REGION` | All services | AWS region (us-east-1) |
| `AWS_ENDPOINT` | All services | LocalStack endpoint (`http://localstack:4566`) |
| `AWS_ACCESS_KEY_ID` | All services | `mock` (LocalStack) |
| `AWS_SECRET_ACCESS_KEY` | All services | `mock` (LocalStack) |
| `FLIGHT_SERVICE_URL` | Booking | Internal URL of the Flight Service |
| `PAYMENT_SERVICE_URL` | Booking | Internal URL of the Payment Service |
| `PAYMENT_ENCRYPTION_KEY` | Payment | 32-byte AES-256 key for at-rest encryption |
| `SNS_TOPIC_ARN` | Booking | ARN of the `booking-confirmed` SNS topic |
| `SQS_QUEUE_URL` | Check-in, Baggage, Notification | SQS queue URL each service polls |

> **Note:** The Payment Service does **not** use `JWT_SECRET` — it is called only by the Booking Service internally and does not authenticate individual user requests.

---

## 10. Production Deployment

An AWS CloudFormation template is available at `infrastructure/cloudformation.yml` for production deployment. It provisions:
- DynamoDB tables with appropriate billing modes and GSIs
- IAM roles and policies per service (least-privilege)
- SNS topics and SQS subscriptions mirroring the local LocalStack setup
