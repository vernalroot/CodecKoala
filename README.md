# CodecKoala

CodecKoala is a desktop app for editing video and audio with plain-language requests. Preview up to four sources, review the proposed changes and export locally with FFmpeg.

**Setup** lets you choose files, describe the edit and pick a destination. **Review** compares the source with the generated command and lets you inspect or edit it. **Export** shows the running job, its log and the finished file.

OpenRouter receives the request, paths and media metadata for command generation. Media and playback previews stay on your computer.

Developer and contributor docs live in [`DEVELOPER_DOCS/`](./DEVELOPER_DOCS/README.md).
End-user guidance lives in [`UserGuide.md`](./UserGuide.md).
Release history lives in [`CHANGELOG.md`](./CHANGELOG.md).

## Requirements

- Node.js 20+ and npm
- `ffmpeg` and `ffprobe` available in your PATH
- OpenRouter API key

## Setup

1. Install dependencies

```bash
npm install
```

2. For local development, create a `.env` file in the project root from `.env.example`:

```bash
OPENROUTER_API_KEY=your_key_here
OPENROUTER_DEFAULT_MODEL=your_preferred_model_id
VIBEFFMPEG_TIMEOUT_MS=30000
```

3. Run the app

```bash
npm run dev
```

## Build

```bash
npm run build
```

## Linux AppImage (Pop!_OS / Ubuntu-style)

### End-user prerequisites

Install FFmpeg once:

```bash
sudo apt update
sudo apt install ffmpeg
```

### Run the packaged app

1. Download the `.AppImage` release file.
2. Make it executable (one time):

```bash
chmod +x CodecKoala-*.AppImage
```

3. Double-click it in your file manager, or run it from a terminal.
4. On first launch, choose **Add API key** to configure OpenRouter.

### Build an AppImage (developer)

```bash
npm install
npm run dist:linux
```

The AppImage will be created in `dist/`.

## Notes

- OpenRouter models list endpoint: `https://openrouter.ai/api/v1/models`
- OpenRouter chat completions endpoint: `https://openrouter.ai/api/v1/chat/completions`
- Settings and history are stored in the app's Electron `userData` directory.
- The repository includes [`.env.example`](./.env.example) as a template; keep your real `.env` out of Git.

## Scripts

- `npm run dev` starts Vite + Electron
- `npm run build` builds renderer + main
- `npm run pack:linux` packages an AppImage from an existing build
- `npm run dist:linux` builds and packages a Linux AppImage
- `npm run lint` runs ESLint
- `npm run typecheck` checks the renderer, main process and unit tests
- `npm test` runs the media, playback range and validation tests
- `npm run test:desktop` builds the app and runs an Electron workflow test on a graphical display. This uses a temporary profile, simulated OpenRouter responses and real FFmpeg exports. Use an isolated test display. The local FFmpeg build needs libx264, AAC, ProRes and libmp3lame support.

## Security

- API key handling stays in the main process and can come from `.env` or in-app settings.
- Renderer never receives the raw API key.
- ffmpeg is spawned with `shell: false` and args array.
