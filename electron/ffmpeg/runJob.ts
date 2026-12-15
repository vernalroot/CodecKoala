import { ChildProcessWithoutNullStreams, spawn } from 'child_process';

export type RunCallbacks = {
  onLog: (line: string) => void;
  onExit: (code: number | null, signal: NodeJS.Signals | null) => void;
};

let currentProcess: ChildProcessWithoutNullStreams | null = null;
let killTimer: NodeJS.Timeout | null = null;

export const runFfmpeg = (args: string[], callbacks: RunCallbacks) => {
  if (currentProcess) {
    throw new Error('An ffmpeg job is already running.');
  }

  const proc = spawn('ffmpeg', args, { shell: false });
  currentProcess = proc;
  let finished = false;

  const finish = (code: number | null, signal: NodeJS.Signals | null) => {
    if (finished) return;
    finished = true;
    if (killTimer) {
      // FFmpeg can handle SIGINT itself and exit with code 255 and no signal.
      signal ??= 'SIGINT';
      clearTimeout(killTimer);
      killTimer = null;
    }
    currentProcess = null;
    callbacks.onExit(code, signal);
  };

  proc.stderr.setEncoding('utf-8');
  proc.stderr.on('data', (chunk) => {
    const text = String(chunk);
    const lines = text.split(/[\r\n]+/).filter((line) => line.length > 0);
    lines.forEach((line) => callbacks.onLog(line));
  });

  proc.on('error', (err) => {
    callbacks.onLog(`ffmpeg failed to start: ${err.message}`);
    finish(null, null);
  });

  proc.on('close', (code, signal) => {
    finish(code, signal);
  });

  return proc;
};

export const cancelFfmpeg = () => {
  if (!currentProcess) return false;

  if (killTimer) return true;
  currentProcess.kill('SIGINT');
  killTimer = setTimeout(() => {
    if (currentProcess) currentProcess.kill('SIGKILL');
  }, 2000);

  return true;
};

export const hasRunningJob = () => Boolean(currentProcess);
