# AeroLink Microservice Airlines - React Frontend

This is the premium React single-page application for AeroLink, built using Vite and styled with Tailwind CSS.

## Features Included
- **Flights View**: Syncs seats in real time via live polling.
- **Saga Bookings**: Coordinates transactions across billing and seats with Compensation rollback support.
- **Passenger Check-in**: Generates visual passes.
- **Luggage tracking**: Features an elegant step stepper tracking bag statuses.

## Standalone Execution (Local Dev)
To run the frontend dev server standalone:
```bash
cd frontend
npm install
npm run dev
```

The dev server proxies API requests to backend service ports on localhost (configured inside `vite.config.js`).

## Docker Compose Execution (Full System Stack)
To compile and launch the frontend alongside the entire microservices container ecosystem:
```bash
cd infrastructure
docker compose up --build
```

The frontend container serves the application on port `3000` under `http://localhost:3000`.
