# CodecKoala user guide

CodecKoala turns a plain-language request into a local FFmpeg export. You can inspect the command and see what will change before you run it.

## First launch

Install FFmpeg and ffprobe. On Ubuntu or Pop!_OS, run `sudo apt install ffmpeg`. Start CodecKoala, click **Add API key**, paste your OpenRouter key and save. Use the gear in the upper right to change the key, select a model or enter a custom model ID. You can also choose a light or dark appearance.

The app saves the key and settings locally in its Electron user data directory. OpenRouter receives your request, the file paths and technical details such as duration and codecs. The media itself stays on your machine. Model usage can incur charges on your OpenRouter account.

## Setup

1. Click **Choose files** or drop up to four local video or audio files into the window. Select a row to preview that file. To change the input order, drag a row or focus it and press Alt + Up or Alt + Down.
2. Write your request or select a quick start. For example, try “Resize to 1080p using H.264 and keep the original audio.”
3. Check **Save as** and **Format**. The suggested name adds `_export` to the first source name. Click **Change** to choose a different name or folder. CodecKoala remembers the last folder you chose. For an audio-only export, select an audio format such as MP3 and ask to extract the audio.
4. Click **Review export**. CodecKoala asks the selected model for a command, checks it against the selected files, and can make up to two repair attempts.

If the player cannot decode a format, **Create preview** asks FFmpeg to make a temporary playback copy. This can take time and disk space for large files. The export always uses the original media.

## Review

Check the request, comparison and destination. **Automatic** means FFmpeg chooses a setting. **See command** means the exact result depends on filters, mapping or multiple inputs. Use **View command** to read the explanation, inspect diagnostic details, copy the command or edit it. **Validate & save** checks edits before applying them.

**Back** and **Edit** return to setup. Changing the files or destination also requires a fresh review. Click **Export video** or **Export audio** to run the reviewed command.

To replace an existing destination, enable replacement during setup, then type `OVERWRITE` when prompted. The app blocks selecting a source as its own output. Prefer a new filename if you want to keep both versions.

In Settings you can opt into automatic export for the current session. The action then reads **Generate & export**. Warnings and existing destinations still require review.

## Export

While FFmpeg runs you can see elapsed time, open **View log**, or cancel. A canceled export can leave a partial file. Check it before retrying. When the job finishes, play the result, check the duration and file size, or select **Open folder**. Choose **New export** to start again.

**History** shows the last 100 local jobs and failed attempts. Expand an entry for its request, files, model, command and available diagnostics. These details can include private filenames or text from your request.

## Troubleshooting

- If **Review export** is disabled, check the input files, request, destination, selected model, API key and FFmpeg installation.
- If the model list fails to load, check your key and connection or enter a model ID in Settings.
- If validation fails, review the reason and choose a single local destination. Remote streams, pipes and multi-file outputs are unsupported.
- If FFmpeg fails, open **View log** and check that your chosen codecs are compatible with the output container.
