import { spawn } from 'child_process';
import { stat } from 'node:fs/promises';
import { isAbsolute } from 'node:path';

export type FFProbeSummary = {
  duration?: number;
  size: number;
  video: { codec: string; width?: number; height?: number; fps?: string }[];
  audio: { codec: string; sampleRate?: number; channels?: number }[];
};

export const runFFprobe = async (path: string): Promise<FFProbeSummary> => {
  if (!isAbsolute(path)) throw new Error('Select a local media file.');
  const info = await stat(path);
  if (!info.isFile()) throw new Error('Choose a media file rather than a folder.');
  return new Promise((resolve, reject) => {
    const args = ['-v', 'error', '-protocol_whitelist', 'file', '-print_format', 'json', '-show_streams', '-show_format', path];
    const proc = spawn('ffprobe', args, { shell: false });
    let settled = false;

    const rejectOnce = (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const resolveOnce = (value: FFProbeSummary) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    let stdout = '';
    let stderr = '';

    proc.stdout.setEncoding('utf-8');
    proc.stderr.setEncoding('utf-8');

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('error', (err) => {
      rejectOnce(err);
    });

    proc.on('close', (code) => {
      if (settled) return;
      if (code !== 0) {
        rejectOnce(new Error(stderr || 'ffprobe failed'));
        return;
      }
      try {
        const json = JSON.parse(stdout);
        const streams = Array.isArray(json.streams) ? json.streams : [];
        const format = json.format || {};

        const summary: FFProbeSummary = {
          size: info.size,
          duration: Number(format.duration) || undefined,
          video: [],
          audio: []
        };

        streams.forEach((stream: any) => {
          if (stream.codec_type === 'video' && !stream.disposition?.attached_pic) {
            summary.video.push({
              codec: stream.codec_name || 'unknown',
              width: stream.width,
              height: stream.height,
              fps: stream.r_frame_rate || stream.avg_frame_rate
            });
          }
          if (stream.codec_type === 'audio') {
            summary.audio.push({
              codec: stream.codec_name || 'unknown',
              sampleRate: stream.sample_rate ? Number(stream.sample_rate) : undefined,
              channels: stream.channels
            });
          }
        });

        if (!summary.video.length && !summary.audio.length) {
          rejectOnce(new Error('No video or audio streams found.'));
          return;
        }
        resolveOnce(summary);
      } catch (err) {
        rejectOnce(err);
      }
    });
  });
};
