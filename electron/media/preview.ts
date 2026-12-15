import { protocol } from 'electron';
import { randomUUID } from 'node:crypto';
import { createReadStream, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn, type ChildProcess } from 'node:child_process';
import { extname, join } from 'node:path';
import { Readable } from 'node:stream';
import { byteRange } from './range';

const types: Record<string, string> = {
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska',
  '.aac': 'audio/aac', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg'
};

// Only issue playback URLs for local files that ffprobe identified as media.
// A renderer request never supplies a filesystem path to this protocol.
type Preview = {
  path: string;
  size: number;
  proxy?: { directory: string; process: ChildProcess; url?: string };
};
const media = new Map<string, Preview>();

export function addPreview(path: string, size: number) {
  const url = `koala-media://preview/${randomUUID()}`;
  media.set(url, { path, size });
  return url;
}

export function releasePreview(url: string) {
  const file = media.get(url);
  if (!file) return;
  media.delete(url);
  if (file.proxy) {
    if (file.proxy.url) media.delete(file.proxy.url);
    else file.proxy.process.kill('SIGKILL');
    rmSync(file.proxy.directory, { recursive: true, force: true });
  }
}

export function clearPreviews() {
  for (const url of media.keys()) releasePreview(url);
}

// Unsupported codecs (e.g. ProRes) can be viewed via an opt-in local proxy.
// Keep export inputs pointing to the original, regardless of the player source.
export function buildPreview(url: string): Promise<string> {
  const source = media.get(url);
  if (!source) throw new Error('This media file is no longer available.');
  if (source.proxy?.url) return Promise.resolve(source.proxy.url);
  if (source.proxy) throw new Error('A preview is already being created.');
  const directory = mkdtempSync(join(tmpdir(), 'codeckoala-preview-'));
  const output = join(directory, 'preview.mp4');
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', [
      '-nostdin', '-v', 'error', '-protocol_whitelist', 'file', '-i', source.path,
      '-map', '0:V:0?', '-map', '0:a:0?', '-sn', '-dn',
      '-vf', 'scale=w=min(960\\,iw):h=min(540\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-ac', '2', '-map_metadata', '-1', output
    ], { stdio: 'ignore' });
    source.proxy = { directory, process: child };
    child.on('error', reject);
    child.once('close', code => {
      const size = statSync(output, { throwIfNoEntry: false })?.size;
      if (code !== 0 || !size || !media.has(url)) {
        rmSync(directory, { recursive: true, force: true });
        source.proxy = undefined;
        reject(new Error('FFmpeg could not create a preview.'));
        return;
      }
      const proxyUrl = addPreview(output, size);
      source.proxy = { directory, process: child, url: proxyUrl };
      resolve(proxyUrl);
    });
  });
}

export function registerPreviewProtocol() {
  protocol.handle('koala-media', request => {
    const file = media.get(request.url);
    if (!file || request.method !== 'GET') return new Response(null, { status: 404 });
    const { path, size } = file;
    const header = request.headers.get('range');
    const range = byteRange(header, size);
    if (!range) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
    const { start, end } = range;
    const headers = new Headers({
      'Accept-Ranges': 'bytes',
      'Content-Type': types[extname(path).toLowerCase()] || 'application/octet-stream',
      'Content-Length': String(end - start + 1),
      'Cache-Control': 'no-store'
    });
    if (header) headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    const stream = createReadStream(path, { start, end, signal: request.signal });
    return new Response(Readable.toWeb(stream, { strategy: { highWaterMark: 4 } }) as ReadableStream, { status: header ? 206 : 200, headers });
  });
}
