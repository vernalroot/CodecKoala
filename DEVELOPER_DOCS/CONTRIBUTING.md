# Contributing

These guidelines apply to CodecKoala.

## Core principles

- Keep command generation and execution safety-first.
- Avoid widening renderer privileges.
- Prefer small, reviewable changes over broad refactors.

## Before opening a PR

1. Run lint:

```bash
npm run lint
```

2. Run the app locally:

```bash
npm run dev
```

3. Sanity-check critical flows:
- Select inputs and output
- Drag and drop inputs, then reorder/remove them
- Generate command
- Validate command
- Run and cancel ffmpeg
- History entry creation
- API key save/remove behavior in Settings

## Change guidelines

- IPC:
  - Add channels in `electron/ipc/channels.ts`.
  - Implement handlers in `electron/ipc/index.ts`.
  - Expose safe wrapper in `electron/preload.ts`.
- Do not expose filesystem/network/process primitives directly to renderer.
- Keep OpenRouter requests and API-key handling in main process code.
- Keep ffmpeg validation strict; if adding allowed flags, document risk and reason in PR.

## Docs updates

Update `DEVELOPER_DOCS` when behavior changes for:
- setup/scripts
- IPC API shape
- validation/security behavior
- build/release process
