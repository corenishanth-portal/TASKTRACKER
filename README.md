# TaskTrack — Team Work, Live Duration & Step Reminder System

Mobile-first and Android PWA-ready team operations workspace built with **React**, **TypeScript**, **Tailwind CSS**, **Framer Motion (`motion/react`)**, **Recharts**, and **Supabase** (Auth, PostgreSQL, and Row Level Security).

## Core Capabilities

- **Staff-First Superadmin Setup**: Superadmin creates staff and lead accounts with **Name**, **Email ID** (for app access), **Phone Number**, **Role Mode** (`admin` / `lead` / `staff`), and **Staff Status** (`active` / `on_duty` / `busy` / `offline`).
- **Next-Important Lead**: Superadmin promotes a Lead to coordinate staffs and assign step-based works.
- **Work Tracker & Live Duration**: Works move across **Pending**, **On-Going** (live ticking timer), and **Completed** (permanent final duration history).
- **Gentle Automatic Step Reminders (Alarm-Free)**: Admin and Leads set per-step reminder intervals so working staff receive silent automatic step nudges until completion.
- **Per-Work Staff Inspection & Problem Chat**: Click any work to inspect all assigned **Working Staffs** (with phone & status), toggle step checklists, and post messages or flag a **Problem Report** (auto-notifying Lead & Superadmin).
- **Exports & Android PWA**: Export CSV / Print PDF reports and install directly onto Android devices via `public/manifest.json`.

## Supabase Setup

1. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Apply migrations in `supabase/migrations/` (`001_initial_schema.sql`, `002_rls_policies.sql`).
3. Verify RLS & schema with `supabase/tests/rls_policies.test.sql`.
