# SDR Role-Play Coach

Voice practice against five realistic AI prospect personas, with structured Claude coaching after each call.

## Live demo

**[Coming soon](https://example.com)** — add your production URL after deploy.

## Screenshot

_Add a screenshot of the home page and coaching report here._

## How it works

You pick a persona, start a voice session powered by ElevenLabs Conversational AI, and run a cold-call style conversation. When you end the call, the app pulls the transcript, scores you on a fixed rubric, and saves a shareable coaching report you can send to hiring managers or recruiters.

## Tech stack

- **Next.js 16** (App Router, React Server Components where applicable)
- **ElevenLabs** (`@elevenlabs/react`) for real-time voice agents
- **Anthropic** (`@anthropic-ai/sdk`) for `claude-sonnet-4-6` coaching reports
- **Supabase** (`@supabase/supabase-js`) for report storage (service role on the server), with an in-memory fallback when `NEXT_PUBLIC_SUPABASE_URL` is unset or Supabase errors
- **Tailwind CSS v4** (design tokens in `app/globals.css`, `tailwind.config.mjs` for content paths)
- **Geist** (`geist/font`) — sans + mono
- **Framer Motion**, **lucide-react**, **CVA**, **clsx**, **tailwind-merge** for UI polish

## Local development

```bash
git clone https://github.com/your-github-username/sdr-roleplay.git
cd sdr-roleplay
npm install
```

Create **`sdr-roleplay/.env.local`** (or symlink to a parent file) with:

```bash
ELEVENLABS_API_KEY=
ANTHROPIC_API_KEY=
NEXT_PUBLIC_AGENT_ID_BANKING=
NEXT_PUBLIC_AGENT_ID_FINTECH=
NEXT_PUBLIC_AGENT_ID_MEDIA=
NEXT_PUBLIC_AGENT_ID_HEALTHCARE=
NEXT_PUBLIC_AGENT_ID_SAAS=

# Supabase (names match Vercel ↔ Supabase integration)
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=

# Optional — canonical site URL for metadata / OG (e.g. https://your-app.vercel.app)
# NEXT_PUBLIC_SITE_URL=
```

### Supabase table

Run in the Supabase SQL editor:

```sql
create table if not exists public.coaching_reports (
  report_id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Optional: tighten RLS — service role bypasses RLS; no anon policies required for this table if only the backend writes.
alter table public.coaching_reports enable row level security;
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Built by

**John Daniels** for the ElevenLabs GTM Agentic Enablement Lead role.
