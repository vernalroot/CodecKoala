# Quickstart

This quickstart covers local development for CodecKoala.

## Requirements

- Node.js 20+
- npm
- `ffmpeg` and `ffprobe` in `PATH`

## Install

```bash
npm install
```

## Dev run

1. Optional: create `.env` in the project root from `.env.example`:

```bash
OPENROUTER_API_KEY=your_key_here
OPENROUTER_DEFAULT_MODEL=your_model_id
VIBEFFMPEG_TIMEOUT_MS=30000
```

2. Start app:

```bash
npm run dev
```

If Electron sandbox issues appear in your local environment, use:

```bash
npm run dev:nosandbox
```

## Build and package

```bash
npm run build
npm run dist:linux
```

Packaged builds read the OpenRouter key from in-app settings; the development `.env` file is mainly for local runs.

## Useful scripts

- `npm run dev`: Electron + Vite dev mode
- `npm run dev:nosandbox`: dev mode with fallback runtime flags
- `npm run build`: production build
- `npm run pack:linux`: package existing build as AppImage
- `npm run dist:linux`: build + package AppImage
- `npm run lint`: run ESLint
