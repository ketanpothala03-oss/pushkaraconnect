# Pushkaralu Connect

**Godavari Pushkaralu — Smart Pilgrim Safety, Sanitation & Incident Management Platform (Demonstration Prototype)**

Pushkaralu Connect connects pilgrims, volunteers, district coordinators, zone supervisors, and field workers around Godavari Pushkaralu ghats so reported issues receive a clear location, accountable assignment, field action, and independent verification.

> **Disclaimer:** This is a demonstration prototype. Sample districts, ghats, QR reporting points, and staff profiles are demonstration data and do not represent official government endorsements or replace emergency services (`112` / `108`).

## Key Capabilities
- **Godavari Cultural Frontend & Accessibility:** Mobile-first responsive UI with large picture buttons, Play/Pause/Replay voice instructions (`te-IN` Shruti Neural & `en-IN` Neerja Expressive Neural clips + browser Web Speech fallback), speech-to-text input, Big Text, and High Contrast toggles across English, Telugu (`తెలుగు`), and Hindi (`हिन्दी`).
- **4-Level QR Location Hierarchy:** `District → Ghat → Zone → Specific QR Reporting Point` with live camera/photo QR decoding (`jsqr`), QR registration (`qrcode`), strict registry validation, and manual fallback for damaged/invalid QRs.
- **Role-Based Operations Workflow (5 Roles):**
  1. **Pilgrim** (`/` , `/scan`, `/report`, `/track`, `/directory`, `/emergency`) — no login required.
  2. **Volunteer** (`/report`) — assisted reporting with mandatory pilgrim consent confirmation.
  3. **Coordinator** (`/operations`, `/admin`) — KPI overview, district incident map, priority & department routing, Supervisor assignment, duplicate grouping, escalation, final verification, recurring hotspots & analytics.
  4. **Supervisor** (`/supervisor`) — task acceptance, ranked Worker allocation, before/after evidence inspection, approve/rework actions.
  5. **Field Worker** (`/worker`) — task acceptance/decline, navigation link, before/after photo upload, assistance requests, and completion submission (`Awaiting Supervisor Verification`).
- **Offline & Weak-Network Resilience:** Local drafts, client-side JPEG compression, and pending-sync retry queue (`useOfflineQueue`), plus clear offline emergency `112` warnings.
- **Supabase Schema Ready:** Full 14-table PostgreSQL schema and Row Level Security policies in [0001_pushkaralu_connect_schema.sql](supabase/migrations/0001_pushkaralu_connect_schema.sql). Runs locally in clearly labeled demonstration mode when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not configured (see `.env.example`).

## Development Commands
```bash
npm install
npm run dev      # Start local Vite dev server
npm run lint     # Run oxlint
npm test         # Run Node unit & QA scenario tests
npm run build    # Production Vite build
```
