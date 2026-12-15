// Runs against the built Electron app. Only the file dialogs and OpenRouter are
// simulated. Media decoding, seeking, validation, encoding and persistence are real.
import { _electron as electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import process from 'node:process';

const root = mkdtempSync(join(tmpdir(), 'koala-test-'));
const source = join(root, 'Demo clip.mov');
const output = join(root, 'Demo clip_export.mp4');
const audio = join(root, 'Track.wav');
const audioOut = join(root, 'Track_export.mp3');
const prores = join(root, 'Intermediate.mov');
const profile = join(root, 'profile');
mkdirSync(profile);
const env = { ...process.env, CODECKOALA_USER_DATA_DIR: profile, OPENROUTER_API_KEY: ' ', OPENROUTER_DEFAULT_MODEL: ' ' };
delete env.ELECTRON_RENDERER_URL;
delete env.VITE_DEV_SERVER_URL;
let app;
try {
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=24',
    '-f', 'lavfi', '-i', 'sine=frequency=220', '-t', '4', '-c:v', 'libx264', '-c:a', 'aac', source]);
  execFileSync('ffmpeg', ['-v', 'error', '-i', source, '-vn', audio]);
  execFileSync('ffmpeg', ['-v', 'error', '-i', source, '-an', '-t', '1', '-c:v', 'prores_ks', prores]);
  const binary = process.env.KOALA_TEST_BINARY;
  app = await electron.launch({ executablePath: binary, args: binary ? ['--mute-audio'] : ['.', '--mute-audio'], env, timeout: 15000 });
  const page = await app.firstWindow();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()); });
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const shot = async name => {
    await page.evaluate(() => document.fonts.ready);
    if (process.env.KOALA_TEST_SHOTS) await page.screenshot({ path: join(process.env.KOALA_TEST_SHOTS, name + '.png') });
  };
  await page.getByText('Source media').waitFor();
  await app.evaluate(({ dialog }, { source, output }) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [source] });
    let attempt = 0;
    globalThis.fetch = async url => {
      if (url.endsWith('/models')) return { ok: true, json: async () => ({ data: [{ id: 'test/model' }] }) };
      if (!url.endsWith('/chat/completions')) throw new Error('Unexpected request');
      if (!attempt++) return { ok: true, json: async () => ({ choices: [{ message: { content: 'invalid JSON' } }] }) };
      const content = JSON.stringify({
        command: 'ffmpeg -i "' + source + '" -vf scale=-2:180 -c:v libx264 -c:a copy "' + output + '"',
        explanation: 'Resize the video and copy the audio.', warnings: [], assumptions: []
      });
      return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) };
    };
  }, { source, output });
  await shot('setup');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(940, 620));
  await page.waitForFunction(() => window.innerWidth === 940);
  await shot('small');
  assert.equal(await page.locator('aside').evaluate(el => el.scrollWidth > el.clientWidth), false);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 830));
  await page.waitForFunction(() => window.innerWidth === 1440);
  await click('Add API key');
  await page.locator('input[type=password]').fill('test-only');
  await click('Save settings');
  await page.getByText('test/model', { exact: true }).waitFor();
  await click('Choose files');
  await page.getByText('Demo clip.mov', { exact: true }).waitFor();
  await click('Resize to 1080p');
  await page.locator('#instruction').fill('Resize to 180p using H.264 and keep the original audio.');
  await shot('loaded');
  await click('Review export');
  await page.getByText('Command validated').waitFor();
  await page.getByText('320 × 180').waitFor();
  await shot('review');
  const video = page.locator('.player video');
  console.log('Source player', await video.evaluate(el => [el.videoWidth, el.duration, el.error?.message]));
  await click('Play');
  await page.waitForFunction(() => document.querySelector('.player video').currentTime > 0.05);
  await click('Pause');
  await page.getByLabel('Seek').click();
  await page.waitForFunction(() => Math.abs(document.querySelector('.player video').currentTime - 2) < 0.1);
  await click('View command');
  await page.getByText('Generation details · 2 of 3 attempts').waitFor();
  const draft = page.getByRole('textbox', { name: 'FFmpeg command' });
  const original = await draft.inputValue();
  await draft.fill(original.replace(output, output + '.other'));
  await click('Validate & save');
  await page.getByRole('alert').waitFor();
  await draft.fill(original.replace('scale=-2:180', 'scale=256:144'));
  await click('Validate & save');
  await page.getByText('256 × 144').waitFor();
  await click('Export video');
  await page.getByText('Export complete').waitFor();
  await shot('export');
  const size = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
    'stream=width,height', '-of', 'csv=p=0', output], { encoding: 'utf8' }).trim();
  assert.equal(size, '256,144');
  await click('Play video');
  await page.getByRole('button', { name: 'Pause video' }).waitFor();
  await click('Pause video');
  await click('View log');
  await page.locator('dialog pre').filter({ hasText: /ffmpeg version/ }).waitFor();
  await click('Close');
  await click('History');
  await page.locator('.history summary').first().click();
  assert.match(await page.locator('.history').innerText(), /scale=256:144/);
  await click('Close');
  await click('New export');
  await click('Choose files');
  await click('Resize to 1080p');
  await page.getByText('Replace existing file after confirmation').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Review export' }).isDisabled(), true);
  await page.getByRole('checkbox').check();
  await click('Review export');
  await click('Export video');
  await page.getByText('Replace existing file?').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Replace and export' }).isDisabled(), true);
  await page.getByRole('textbox').fill('OVERWRITE');
  await click('Replace and export');
  await page.getByText('Export complete').waitFor();
  assert.equal(JSON.parse(readFileSync(join(profile, 'history.json'))).length, 2);
  await click('New export');
  await app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files });
  }, [prores, audio]);
  await click('Choose files');
  await click('Create preview');
  await page.waitForFunction(() => document.querySelector('.player video').videoWidth > 0);
  await click('Play');
  await click('Pause');
  await page.locator('.file-info').last().press('Alt+ArrowUp');
  assert.match(await page.locator('.file-info').first().innerText(), /Track.wav/);
  await click('Remove Intermediate.mov');
  await page.locator('select').selectOption('mp3');
  await page.locator('#instruction').fill('Convert to MP3.');
  await app.evaluate((_electron, { audio, audioOut }) => {
    globalThis.fetch = async () => {
      const content = JSON.stringify({
        command: 'ffmpeg -i "' + audio + '" -c:a libmp3lame "' + audioOut + '"',
        explanation: 'Encode as MP3.', warnings: [], assumptions: []
      });
      return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) };
    };
  }, { audio, audioOut });
  await click('Settings');
  await click('Light');
  await click('Save settings');
  await page.locator('[data-theme="light"]').waitFor();
  await click('Review export');
  await click('Export audio');
  await page.getByText('Export complete').waitFor();
  await click('Play audio');
  await click('Pause audio');
  await shot('audio');
  assert.equal(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', audioOut],
    { encoding: 'utf8' }).trim(), 'mp3');
  await click('New export');
  // A real file object from Chromium exercises the preload bridge used by drops.
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.hidden = true;
    document.body.appendChild(input);
  });
  await page.locator('input[type=file]').setInputFiles(source);
  await page.evaluate(() => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(document.querySelector('input[type=file]').files[0]);
    document.querySelector('main').dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true }));
  });
  await page.getByText('Demo clip.mov', { exact: true }).waitFor();
  await page.locator('select').selectOption('mkv');
  await page.locator('#instruction').fill('Copy the tracks to MKV.');
  await app.evaluate((_electron, { source, target }) => {
    globalThis.fetch = async () => {
      const content = JSON.stringify({
        command: 'ffmpeg -re -i "' + source + '" -c copy "' + target + '"',
        explanation: 'Copy both tracks.', warnings: [], assumptions: []
      });
      return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) };
    };
  }, { source, target: output.replace('.mp4', '.mkv') });
  await click('Settings');
  await page.getByText('Auto-export after validation for this session').click();
  await click('Save settings');
  await click('Generate & export');
  await click('Cancel export');
  await page.getByText('Export canceled.').waitFor();
  assert.equal(JSON.parse(readFileSync(join(profile, 'history.json')))[0].status, 'canceled');
  assert.deepEqual(errors, []);
  console.log('Desktop workflow passed');
} finally {
  if (app) await app.close();
  rmSync(root, { force: true, recursive: true });
}
