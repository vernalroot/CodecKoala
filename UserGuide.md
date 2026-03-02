# CodecKoala User Guide

CodecKoala helps you turn plain-English video/audio editing requests into safe `ffmpeg` commands, then run them for you.

If you are new to tools like this, no problem. This guide walks you through everything step by step.

## What This App Does

You can tell CodecKoala what you want, for example:

- "Trim the first 10 seconds off this video."
- "Convert this file to MP4."
- "Lower audio volume a little."

CodecKoala will:

1. Build an `ffmpeg` command from your request.
2. Check that the command is safe and matches the files you selected.
3. Run the command and show logs/status.

## First-Time Setup

### 1. Install ffmpeg and ffprobe

CodecKoala needs `ffmpeg` and `ffprobe` installed on your computer.

On Ubuntu/Pop!_OS:

```bash
sudo apt update
sudo apt install ffmpeg
```

### 2. Get an OpenRouter API key

CodecKoala uses OpenRouter to generate commands from your text request.

1. Create/sign in to an OpenRouter account.
2. Create an API key.
3. Keep it ready for the app.

### 3. Start CodecKoala

Open the app. On first launch, you should see API key/setup prompts.

### 4. Enter your API key

In the app settings/setup area:

1. Paste your OpenRouter API key.
2. (Optional) choose a default model.
3. Save.

CodecKoala stores these settings locally in the app. You only need to do this once unless your key or preferred model changes.

## How To Use CodecKoala

### Step 1: Add input files

- Click to select one or more input media files.
- You can also drag and drop files into the app.

### Step 2: Choose output file

- Pick where the new file should be saved.
- Confirm the output filename and extension (like `.mp4`).
- If the file already exists, enable Overwrite only if you want CodecKoala to replace it after confirmation.

Tip: Keep output in a folder you can easily find later.

### Step 3: Write your request

In the prompt box, type what you want in normal language.

Good examples:

- "Convert this MOV to MP4 using H.264."
- "Resize this video to 1080p."
- "Extract audio from this video into MP3."

Try to be specific but simple.

### Step 4: Pick model (or use default)

- If you already set a default model, you can usually leave this alone.
- If needed, choose another model from the list.

### Step 5: Generate command

- Click generate.
- CodecKoala creates a command and checks it.

If validation blocks the command, the app will tell you why.

### Step 6: Review and run

- Review the generated command/explanation.
- Click run to start processing.
- Watch progress in the logs panel.
- If overwrite is enabled and the destination already exists, type `OVERWRITE` when prompted.

### Step 7: Check result

When finished, open your output folder and verify the file plays correctly. You can also review previous jobs in the History panel.

## Troubleshooting

### "ffmpeg or ffprobe not found"

Cause: ffmpeg is not installed (or not available in PATH).

Fix:

1. Install ffmpeg (see setup step 1).
2. Close and reopen the app.

### "Missing API key" or models not loading

Cause: OpenRouter key is missing/invalid.

Fix:

1. Open settings.
2. Re-enter API key and save.
3. Confirm your default model if you use one.
4. Try loading models again.

### "Validation blocked run"

Cause: Generated command did not pass safety checks.

Fix:

1. Make sure selected input/output files are correct.
2. Rewrite your request more clearly (for example, avoid asking for streams/URLs/pipes).
3. Generate again.

### Output file already exists

Cause: The output path already has a file with that name.

Fix options:

1. Turn on overwrite in the app, or
2. Pick a different output filename.

### Job fails during run

Possible causes:

- Unsupported media format
- Invalid combination of requested settings
- Corrupted input file

What to try:

1. Use a simpler request first (example: plain conversion).
2. Test with a different input file.
3. Check logs panel for error text.

## Best Practices

- Start with simple prompts, then make them more detailed.
- Use clear output names like `myvideo_1080p.mp4`.
- Keep originals untouched by saving outputs to new filenames.
- Run one job at a time.
- Rotate and replace your OpenRouter key if you think it was ever exposed.

## Quick Safety Note

CodecKoala is designed to run validated commands and block risky patterns, but you should still review outputs and keep backups of important files.
