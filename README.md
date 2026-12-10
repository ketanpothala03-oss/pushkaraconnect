# pushkaraconnect

Pushkaralu Connect — QR-powered public reporting, incident management, and field-resource coordination for Godavari Pushkaralu 2027 (built per [architecture.md](./architecture.md)).

## Features Implemented

- **Public QR Directory & No-Login Reporting (`/g/:ghatCode`, `/qr/:qrIdentifier`)**: Resolves Ghat-level (`GH-001`..`GH-500`) and Facility-level (`QR-GH024-ZA-WR01`) QR identifiers, renders facility maps, compresses photographs client-side, attaches optional GPS precision, handles offline queuing, and issues an unguessable complaint tracking token.
- **Public Complaint Tracking (`/track`)**: Token-verified status tracking across the full lifecycle (`NEW` → `UNDER_REVIEW` → `VERIFIED` → `ASSIGNED` → `ACCEPTED` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`).
- **Central Operations Control Room (`/operations`)**: Live KPIs, interactive Leaflet + OpenStreetMap incident map with priority/status color markers, multi-filter incident feed, unacknowledged P0 emergency alerts, duplicate report detection & linking, human-approved worker recommendations, and operational analytics.
- **Field Worker & Volunteer Console (`/worker`)**: Availability toggles, assigned task feed, OpenStreetMap navigation links, accept/decline with reason, field progress updates, support escalation, and completion photo uploads.
- **Admin & 500-Ghat Registry (`/admin`)**: Searchable 500-ghat directory, facility QR code generator, and configurable category-to-department routing.
- **Supabase Backend (`supabase/`)**: Full 12-table PostgreSQL schema with Row Level Security (`supabase/migrations/001_initial_schema.sql`), 500-ghat seed (`002_seed_data.sql`), and Edge Functions (`submit-incident`, `track-incident`).

## Local Development

```bash
npm install
npm run dev
```

By default (when `.env` has no `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`), the app runs in **Demo Store** mode with all 500 ghats pre-seeded in `localStorage` and cross-tab live updates via `BroadcastChannel`. To connect Supabase, copy `.env.example` to `.env` and fill in your project URL and anon key.
