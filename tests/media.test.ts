import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { byteRange } from '../electron/media/range';
import { validateArgs, injectOverwriteFlag } from '../electron/ffmpeg/validateArgs';
import { clock, comparison, duration, fileSize, metadata, suggestOutput, withFormat, type Media } from '../src/renderer/media';

const clip: Media = {
  path: '/clips/Alpine.mov', url: 'koala-media://preview/clip',
  summary: { size: 1053400, video: [{ codec: 'hevc', width: 3840, height: 2160, fps: '24000/1001' }], audio: [{ codec: 'aac' }] }
};

test('preview reads support seeking, suffixes, full files and invalid ranges', () => {
  assert.deepEqual(byteRange(null, 100), { start: 0, end: 99 });
  assert.deepEqual(byteRange('bytes=0-0', 100), { start: 0, end: 0 });
  assert.deepEqual(byteRange('bytes=20-', 100), { start: 20, end: 99 });
  assert.deepEqual(byteRange('bytes=20-100', 100), { start: 20, end: 99 });
  assert.deepEqual(byteRange('bytes=-10', 100), { start: 90, end: 99 });
  for (const range of ['bytes=9-8', 'bytes=100-', 'bytes=-', 'bytes=-0', 'bytes=1-2,3-4']) {
    assert.equal(byteRange(range, 100), undefined);
  }
  assert.equal(byteRange(null, 0), undefined);
});

test('destination names preserve the directory and only replace the last extension', () => {
  assert.equal(suggestOutput('/Demo clip.v2.mov', '', 'mp4'), '/Demo clip.v2_export.mp4');
  assert.equal(suggestOutput(clip.path, '/other/', 'mp3'), '/other/Alpine_export.mp3');
  assert.equal(suggestOutput('C:\\Clips\\New.mov', 'D:\\Exports', 'mkv'), 'D:\\Exports\\New_export.mkv');
  assert.equal(withFormat('/folder.2/My show.mp4', 'mov'), '/folder.2/My show.mov');
  assert.equal(withFormat('/folder.2/Name', 'mp4'), '/folder.2/Name.mp4');
  assert.equal(withFormat('', 'mp4'), '');
});

test('review reflects the actual arguments, including copy and mute', () => {
  const rows = comparison([clip], 'out.mp4', ['-vf', 'scale=-2:1080', '-c:v', 'libx264', '-c:a', 'copy']);
  assert.deepEqual(rows, [
    ['Format', 'MOV', 'MP4'], ['Resolution', '3840 × 2160', '1920 × 1080'],
    ['Video', 'HEVC', 'H.264'], ['Audio', 'AAC', 'AAC (copy)']
  ]);
  assert.deepEqual(comparison([clip], 'out.mp3', ['-c:a', 'libmp3lame'])[2], ['Video', 'HEVC', 'Removed']);
  assert.deepEqual(comparison([clip], 'out.mov', ['-an']).at(-1), ['Audio', 'AAC', 'Removed']);
  assert.equal(comparison([clip], 'out.mov', ['-vf', 'transpose=1'])[1][2], 'See command');
  assert.equal(comparison([clip, clip], 'out.mov', ['-filter_complex', 'overlay'])[1][2], 'See command');
});

test('metadata and time display handle fractional frame rates and long media', () => {
  assert.deepEqual(metadata(clip.summary), ['3840 × 2160', '23.98 fps', 'HEVC', 'AAC']);
  assert.equal(clock(3650.1), '1:00:50');
  assert.equal(duration(126), '2 min 6 sec');
  assert.equal(duration(0.1), '< 1 sec');
  assert.equal(fileSize(84_200_000), '84.2 MB');
});

test('editing an export cannot redirect it or silently overwrite a file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'koala-check-'));
  try {
    const source = join(dir, 'source.mov');
    const output = join(dir, 'export.mp4');
    const args = ['-i', source, '-c', 'copy', output];
    writeFileSync(source, '');
    assert.equal(validateArgs(args, [source], output, false).allowed, true);
    assert.equal(validateArgs([...args, source], [source], output, true).allowed, false);
    assert.equal(validateArgs(['-i', source, source], [source], source, true).allowed, false);
    writeFileSync(output, '');
    assert.equal(validateArgs(['-y', ...args], [source], output, false).allowed, false);
    assert.equal(validateArgs(args, [source], output, true).allowed, true);
    assert.deepEqual(injectOverwriteFlag(['-y', ...args], false), ['-n', ...args]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
