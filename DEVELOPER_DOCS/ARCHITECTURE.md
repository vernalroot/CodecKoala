# Architecture

## Stack

- Electron (main + preload)
- React + Vite renderer
- TypeScript across both processes
- OpenRouter for LLM command generation
- Local `ffmpeg`/`ffprobe` execution

## High-level flow

1. Renderer gathers instruction, input files, output file, and model.
2. Renderer calls main process via preload API (`window.ckoala`).
3. Main process generates command through OpenRouter with repair attempts.
4. Main process parses and validates generated command against selected files and safety rules.
5. Review reads the sanitized arguments to compare the first input with the proposed output. Manual changes must validate before they can replace the reviewed command.
6. The main process revalidates the command at execution time, checks overwrite confirmation and runs `ffmpeg`. Logs stream over IPC. The invocation resolves on exit with the job result and elapsed time.
7. After success the renderer probes the output for playback and the receipt. The renderer writes history from the job that was submitted.

## Main directories

- `electron/main.ts`: window lifecycle and Electron startup flags
- `electron/preload.ts`: context bridge API exposed to renderer
- `electron/ipc/`: IPC channels and handlers
- `electron/llm/`: prompt construction and OpenRouter calls
- `electron/ffmpeg/`: command parsing, validation, and execution
- `electron/media/ffprobe.ts` extracts media summaries.
- `electron/media/preview.ts` serves local media with byte ranges through opaque playback URLs. For incompatible codecs a user can request a temporary H.264/AAC copy. Removing the file, starting a new export or closing the window releases the preview.
- `electron/history/store.ts`: history persistence
- `electron/util/settings.ts`: settings persistence
- `src/renderer/`: React UI and components

## Security boundaries

- Renderer runs without Node integration (`nodeIntegration: false`).
- Renderer only accesses allowed capabilities through preload bridge.
- API key stays in main process settings/env; `getSettings` strips the raw key before returning.
- Command execution uses `spawn` with `shell: false`.
- Validation blocks risky flags/protocols/devices and requires selected input/output paths.

## Persistence

- Settings and history are stored in Electron `userData` directory.
- Files are written via temp-file rename pattern for safer saves.
