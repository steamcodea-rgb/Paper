# Paper

Paper is an Arabic-first AI page builder with a visual preview, an editor, a build flow, and a development workshop.

## Next.js migration

The repository is being migrated incrementally to Next.js App Router.

- `src/app` contains the Next.js application routes and layouts.
- `src/app/api/chat/route.ts` is the server-side AI gateway.
- `src/server` contains server-only infrastructure and security utilities.
- `src/components/paper/LegacyWorkspace.tsx` mounts the editor in the Next.js document without an outer iframe and loads its TypeScript controller.
- `src/components/paper/WorkspaceHeader.tsx` renders the header and section navigation in React.
- `src/components/paper/BuilderView.tsx`, `ChatView.tsx`, and `LibraryView.tsx` isolate the main application views as React components.
- `src/components/paper/StudioView.tsx` isolates the development workshop and its preview surface.
- `src/components/paper/legacy-markup.ts` temporarily holds the remaining overlays and dialogs until they are extracted into independent components.
- `src/client/legacy.ts` is the TypeScript DOM controller bundled by Next.js. The old standalone HTML URL redirects to the main Next.js workspace.

The static markup adapter and imperative DOM controller are compatibility layers. New behavior belongs in the typed client services and React components.

The browser controller is compiled as strict TypeScript (`strict: true`) with no `@ts-nocheck`, `@ts-ignore`, or `@ts-expect-error` escape directives. Its DOM compatibility layer remains in `src/client/legacy.ts`, while new application logic belongs in the extracted typed client modules.

Before merging changes, run the complete verification pipeline:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

`npm run build` runs the tests, lint, typecheck, and Next.js production build in sequence.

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

Configure these values in the hosting provider's server environment only. Paper currently allows open usage without account quotas. The gateway applies request validation and payload-size safeguards; these are technical abuse protections, not user usage plans.

| Variable | Purpose |
| --- | --- |
| `PAPER_PRIMARY_API_URL` and `PAPER_SECONDARY_API_URL` | Private upstream endpoints configured on the server |
| `NVIDIA_API_KEY` and `NOX_API_KEY` | Existing encrypted server credentials (never sent to the browser) |
| `PAPER_MODEL_ID_MINIMAX` / `PAPER_MODEL_ID_STEPFUN` | Model identifiers resolved only by the server |

Never use `NEXT_PUBLIC_` for these values. The browser calls only the same-origin `/api/chat` endpoint. Upstream URLs, credentials, and model identifiers are read from server environment variables; they are not embedded in the browser assets.

## Security status — open-use gateway

Implemented in this stage:

- Request body size and prompt length validation.
- Strict model allow-list.
- Session identifier length cap.
- Required same-origin browser request validation for API calls.
- Generic upstream errors that do not forward provider error bodies.
- No-store response headers.
- Server-side provider credentials and routing.

Important limitations that must be resolved before treating the service as production-hardened:

1. No login requirement or user usage quotas are implemented by design. The service is open-use; technical payload validation is not a usage quota.
2. Same-origin validation and payload-size validation are abuse barriers, not authentication. A determined automated client can forge browser headers.
3. Shared infrastructure-level abuse protection (for example, a challenge/WAF rule) may still be needed if the public endpoint is attacked. It must not become a normal-user usage quota.
4. Project ownership, cloud persistence, and session ownership remain pending.
5. The legacy editor is still mounted in a compatibility iframe. The AI transport has been extracted into its own browser module; visual feature extraction into React components is ongoing.

## Supabase

The connected Supabase account was reachable during setup, but its project listing was empty. No Supabase project, database, or authentication configuration was changed. Authentication integration must wait until the intended Supabase project is available and verified.

## Data

Until the project database and authenticated ownership model are implemented, existing project data remains in browser storage as in the previous version. Do not assume cross-device synchronization or server-side project backups.
