<p align="center">
  <img src="./src/renderer/assets/koala.png" width="300" alt="The CodecKoala mascot holding a filmstrip in front of mountain peaks">
</p>

<h1 align="center">CodecKoala</h1>

<p align="center">
  Describe a video or audio edit in plain English. Review the FFmpeg command and export on your computer.
</p>

<p align="center">
  <strong><a href="https://github.com/vernalroot/CodecKoala/releases/latest/download/CodecKoala-x86_64.AppImage">Download the latest Linux AppImage (x86_64)</a></strong>
  · <a href="https://github.com/vernalroot/CodecKoala/releases/latest">Release notes</a>
  · <a href="./UserGuide.md">User guide</a>
</p>

## From a request to a finished file

### 1. Set up your edit

Drop in up to four files, choose a destination and describe what you want. For example, “Convert to a 1080p MP4 using H.264 and keep the original audio.”

![Setup screen with a media drop zone, request field, quick starts and output format](./docs/screenshots/setup.png)

### 2. Review the changes

Preview the source and compare the proposed format, resolution and codecs. In this example, the video goes from 4K to 1080p and the AAC audio is copied without re-encoding. Select **View command** to inspect or edit the validated FFmpeg command.

![Review screen comparing a 4K MOV with a 1080p MP4, with the original AAC track preserved](./docs/screenshots/review.png)

### 3. Export and play

Follow the FFmpeg log while the export runs. When it finishes, play the result, check its size or open the folder where you saved it.

![Export screen showing playback of the finished alpine lake video, its duration, file size and destination](./docs/screenshots/export.png)

## Run on Linux

You’ll need a 64-bit x86 Linux system, `ffmpeg` and `ffprobe` on your PATH, and an OpenRouter API key. On Ubuntu or Pop!_OS, install both media tools with the FFmpeg package.

```bash
sudo apt update
sudo apt install ffmpeg
```

[Download the AppImage](https://github.com/vernalroot/CodecKoala/releases/latest/download/CodecKoala-x86_64.AppImage), then run these commands in your download folder.

```bash
chmod +x CodecKoala-x86_64.AppImage
./CodecKoala-x86_64.AppImage
```

On first launch, choose **Add API key**. You can change the key or select a model in **Settings**. Model usage may incur charges on your OpenRouter account.

## What stays local

FFmpeg runs on your computer. Your media files and playback previews stay there. CodecKoala sends your request, file paths and media metadata to OpenRouter to generate the command.

Settings and history are stored in Electron’s `userData` directory. The main process reads the API key from settings or the environment and runs FFmpeg with an argument array and `shell: false`. CodecKoala validates the command before running it and asks for confirmation before replacing an existing file.

## Develop locally

Install Node.js 20 or newer, npm and FFmpeg. From the repository root, run the following commands.

```bash
npm ci
npm run dev
```

You can configure OpenRouter in the app or copy [`.env.example`](./.env.example) to `.env` for development. Keep your real key out of Git.

```dotenv
OPENROUTER_API_KEY=your_key_here
OPENROUTER_DEFAULT_MODEL=your_preferred_model_id
VIBEFFMPEG_TIMEOUT_MS=30000
```

| Command | Purpose |
| --- | --- |
| `npm run build` | Build the Electron app and React interface |
| `npm run dist:linux` | Build and package `dist/CodecKoala-x86_64.AppImage` |
| `npm run pack:linux` | Package a previously built app |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check TypeScript across the app and unit tests |
| `npm test` | Test media details, playback ranges and command validation |
| `npm run test:desktop` | Build and test the Electron workflow with real FFmpeg exports and simulated OpenRouter responses |

Run the desktop test on an isolated graphical display. It uses a temporary profile and requires FFmpeg with libx264, AAC, ProRes and libmp3lame support.

[Developer documentation](./DEVELOPER_DOCS/README.md) · [Contributing](./DEVELOPER_DOCS/CONTRIBUTING.md) · [Changelog](./CHANGELOG.md) · [License](./LICENSE)
