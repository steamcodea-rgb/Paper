# Paper

Paper is an Arabic-first AI page builder with a visual preview, an editor, a build flow, and a development workshop.

## Next.js migration

The repository is being migrated incrementally to Next.js App Router.

- `src/app` contains the Next.js application routes and layouts.
- `src/app/api/chat/route.ts` is the server-side AI gateway.
- `src/server` contains server-only infrastructure and security utilities.
- `public/legacy.html` temporarily hosts the existing editor so the migration does not discard working UI behavior.
- The root Next.js page currently mounts that compatibility UI. The next migration stages will extract the builder, chat, thinking, preview, and project-state features into independent React components and services.

The compatibility page is temporary, not the final component architecture.

## Development

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Build and run:

```bash
npm run build
npm start
```

## Server environment

Configure these variables in the hosting provider's server environment only. Keep `PAPER_API_ENABLED=false` until authentication and shared account quotas have been implemented and verified:

| Variable | Purpose |
| --- | --- |
| `NVIDIA_API_KEY` | Server-side credential for the models routed through the private gateway |
| `NOX_API_KEY` | Server-side credential for the GPT-6 route |

Never prefix provider credentials with `NEXT_PUBLIC_`. Do not put credentials in HTML, browser JavaScript, client components, or responses.

The browser calls only the same-origin `/api/chat` endpoint. Provider endpoints and credentials are held in the server route.

## Security status — migration stage 1

Implemented in this stage:

- Request body size and prompt length validation.
- Strict model allow-list.
- Session identifier length cap.
- Same-origin browser request check when an Origin header is present.
- Generic upstream errors that do not forward provider error bodies.
- No-store response headers.
- Request throttling as an initial guard.
- Server-side provider credentials and routing.

Important limitations that must be resolved before treating the service as production-hardened:

1. Authentication and per-account authorization are not yet integrated. Do not expose paid or costly model access publicly until this is implemented.
2. The current in-memory rate limiter is per server instance and is not a global quota. Replace it with an atomic shared store and account-level limits.
3. Project ownership, session ownership, abuse monitoring, concurrency quotas, and durable usage accounting are still pending.
4. The current compatibility UI still runs in the browser. Its features are being extracted into server/client modules incrementally.
5. A browser Origin check is not authentication and does not stop scripts or bots that can forge HTTP headers.

## Supabase

The connected Supabase account was reachable during setup, but its project listing was empty. No Supabase project, database, or authentication configuration was changed. Authentication integration must wait until the intended Supabase project is available and verified.

## Data

Until the project database and authenticated ownership model are implemented, existing project data remains in browser storage as in the previous version. Do not assume cross-device synchronization or server-side project backups.
