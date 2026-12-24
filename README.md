# Cloudnativechaos Event Pass Generator

Web application for registering attendees and generating **1080 × 1350 px (4:5)** participant passes for **Cloudnativechaos: From Classroom to Production** (4 January 2027, Pune).

## Features

- **Attendee Registration & Photo Cropping**: Collects full name, email address, optional organization/college, and a required participant photograph (JPG, PNG, or WebP up to 5 MB) with interactive horizontal/vertical circular crop positioning.
- **Dynamic SVG & PNG Pass Generation**: Renders a `1080 × 1350` SVG pass with automatic single-line attendee name scaling, circular portrait clipping, partner branding, and an embedded QR verification code. Exports both SVG and `sharp`-rendered PNG downloads, plus a dedicated `8in × 10in` print layout.
- **Persistent Identity & QR Verification**: Issues a unique `registration_id` and opaque `qr_token` per attendee stored in SQLite (`better-sqlite3`). Public `/verify/:token` checks pass validity and marks passes as verified.
- **Organizer Dashboard (`/admin`)**: Session-authenticated admin portal with live stats, attendee search, camera/upload QR scanner (`html5-qrcode`) for check-in, attendee editing, pass regeneration, pass revocation, PNG/SVG pass viewing, and CSV export.

## Tech Stack

- **Frontend**: Vite, vanilla ES modules, CSS (`Cormorant Garamond` & `Figtree` typography)
- **Backend**: Node.js, Express 5, `express-session`, `multer`, `better-sqlite3`
- **Pass & Image Processing**: `qrcode`, `sharp`, `html5-qrcode`
- **Testing**: Node.js built-in test runner (`node --test`)

## Getting Started

### Prerequisites

- Node.js 20+ (tested on Node 24)
- npm

### Installation

```bash
npm install
```

### Development

Start the development server (runs Express with Vite middleware on `http://localhost:3000` by default):

```bash
npm run dev
```

### Bootstrap an Admin Account

To access the organizer dashboard at `/admin`, create an administrator account using `ADMIN_USERNAME` and `ADMIN_PASSWORD`:

```bash
ADMIN_USERNAME=admin ADMIN_PASSWORD="your-strong-password" npm run bootstrap-admin
```

### Production

Build the frontend assets and start the server in production mode:

```bash
npm run build
SESSION_SECRET="replace-with-at-least-32-random-characters" \
PUBLIC_BASE_URL="https://passes.example.com" \
npm start
```

> **Note:** In production (`NODE_ENV=production` or `--production`), `SESSION_SECRET` (at least 32 characters) and `PUBLIC_BASE_URL` (HTTPS origin for QR verification links) are required.

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP server port |
| `EVENT_PASS_DB` | `data/event-pass.sqlite` | SQLite database file path |
| `EVENT_PASS_UPLOADS` | `data/uploads` | Directory for uploaded attendee photos |
| `PUBLIC_BASE_URL` | `""` | Base HTTPS URL used to build QR `/verify/:token` links |
| `SESSION_SECRET` | Auto-generated in dev | Session signing secret (minimum 32 characters in production) |
| `EVENT_PASS_SESSION_SECRET_FILE` | `data/session-secret` | Fallback file for persisted dev session secret |
| `ADMIN_USERNAME` | — | Used only by `npm run bootstrap-admin` |
| `ADMIN_PASSWORD` | — | Used only by `npm run bootstrap-admin` |

## Scripts

- `npm run dev` — Start the Express + Vite development server
- `npm run build` — Build production frontend bundle into `dist/`
- `npm start` — Run the production server (`node server/app.js --production`)
- `npm run bootstrap-admin` — Create an organizer account in SQLite
- `npm test` — Run all unit and integration tests (`node --test`)

## Project Structure

```text
├── index.html               # Registration & pass preview entry page
├── public/assets/brand/     # Brand & partner logos (AWS, SBG, CNC, McDonald's, XchangeHub)
├── src/
│   ├── event.js             # Event metadata (title, date, time, venue, location)
│   ├── pass.js              # 1080×1350 SVG pass renderer & dynamic name scaling
│   ├── main.js              # Attendee registration, photo crop preview, download/print
│   ├── admin.js             # Organizer dashboard & QR check-in scanner
│   └── styles.css           # Light/dark responsive UI and print styles
├── server/
│   ├── app.js               # Express app, REST API, SVG/PNG pass endpoints, verification
│   ├── db.js                # SQLite schema & WAL initialization
│   ├── auth.js              # Admin password hashing & session helpers
│   ├── images.js            # Photo validation, circular crop extraction, storage
│   └── create-admin.js      # CLI script to bootstrap an admin user
└── tests/
    ├── pass.test.js         # SVG pass rendering, scaling, and privacy boundary tests
    └── server.test.js       # End-to-end API, persistence, auth, and security tests
```

## API Overview

- **Attendee**: `GET /api/me`, `POST /api/register`, `GET /api/me/photo`, `GET /api/me/pass.svg`, `GET /api/me/pass.png`
- **Verification**: `GET /verify/:token`
- **Admin** (authenticated): `POST /api/admin/login`, `GET /api/admin/me`, `POST /api/admin/logout`, `GET /api/admin/stats`, `GET /api/admin/attendees`, `GET /api/admin/attendees/:id`, `PATCH /api/admin/attendees/:id`, `DELETE /api/admin/attendees/:id`, `POST /api/admin/attendees/:id/regenerate`, `GET /api/admin/attendees/:id/pass.svg`, `GET /api/admin/attendees/:id/pass.png`, `POST /api/admin/verify`, `GET /api/admin/export.csv`
