import { accessSync, closeSync, constants, existsSync, openSync, unlinkSync } from 'fs';
import { dirname, join } from 'path';
import { isBlockedDevice, isBlockedFlag, isBlockedMultiFile, isBlockedProtocol } from '../util/pathSafety';

export type ValidationResult = {
  allowed: boolean;
  reasons: string[];
  warnings: string[];
  sanitizedArgs: string[];
  outputExists: boolean;
};

const valueOptions = new Set([
  '-c',
  '-c:v',
  '-c:a',
  '-b',
  '-b:v',
  '-b:a',
  '-crf',
  '-preset',
  '-vf',
  '-af',
  '-filter_complex',
  '-r',
  '-s',
  '-s:v',
  '-vcodec',
  '-acodec',
  '-ar',
  '-ac',
  '-t',
  '-ss',
  '-to',
  '-map',
  '-pix_fmt',
  '-movflags',
  '-profile:v',
  '-level',
  '-metadata',
  '-metadata:s:v',
  '-metadata:s:a'
]);

const stripOverwrite = (args: string[]) => args.filter((t) => t !== '-y' && t !== '-n');

export const validateArgs = (args: string[], inputs: string[], output: string, overwrite: boolean): ValidationResult => {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const sanitizedArgs = stripOverwrite(args);

  if (!inputs.length || !output) reasons.push('Choose input and output files.');
  if (inputs.includes(output)) reasons.push('Choose a different output to protect your source file.');
  const inputSet = new Set(inputs);
  const inputIndexes: number[] = [];

  for (let i = 0; i < sanitizedArgs.length; i += 1) {
    const token = sanitizedArgs[i];
    if (token === '-i') {
      const value = sanitizedArgs[i + 1];
      if (!value) {
        reasons.push('Missing value after -i.');
        continue;
      }
      inputIndexes.push(i + 1);
      if (!inputSet.has(value)) {
        reasons.push(`Input path not allowed: ${value}`);
      }
    }
  }

  if (inputIndexes.length !== inputs.length) {
    warnings.push('Number of -i inputs does not match selected inputs.');
  }

  const bareTokens: { token: string; index: number }[] = [];
  for (let i = 0; i < sanitizedArgs.length; i += 1) {
    const token = sanitizedArgs[i];
    const lower = token.toLowerCase();

    if (token === '-i') {
      i += 1;
      continue;
    }

    if (valueOptions.has(lower)) {
      i += 1;
      continue;
    }

    if (lower.startsWith('-')) {
      if (lower === '-f') {
        const fmt = sanitizedArgs[i + 1];
        if (fmt && isBlockedMultiFile(fmt)) {
          reasons.push(`Blocked output format: ${fmt}`);
        }
        i += 1;
      }
      if (isBlockedMultiFile(lower)) {
        reasons.push(`Blocked multi-file flag detected: ${token}`);
      }
      if (isBlockedFlag(lower)) {
        reasons.push(`Blocked flag: ${token}`);
      }
      continue;
    }

    if (inputIndexes.includes(i)) {
      continue;
    }

    if (isBlockedProtocol(token)) {
      reasons.push(`Blocked protocol or pipe token: ${token}`);
    }

    if (isBlockedDevice(token)) {
      reasons.push(`Blocked device token: ${token}`);
    }

    if (isBlockedMultiFile(token)) {
      reasons.push(`Blocked multi-file format token: ${token}`);
    }

    bareTokens.push({ token, index: i });
  }

  if (bareTokens.length === 0) {
    reasons.push('No output file found.');
  }

  if (bareTokens.length > 1) {
    reasons.push('Multiple output-like tokens detected. Only a single output is allowed.');
  }

  const outputToken = bareTokens.length > 0 ? bareTokens[bareTokens.length - 1].token : '';
  if (outputToken && outputToken !== output) {
    reasons.push(`Output path must match selected output: ${output}`);
  }

  const outputExists = output ? existsSync(output) : false;
  if (outputExists && !overwrite) {
    reasons.push('Output file exists and overwrite is disabled.');
  }

  if (output) {
    if (outputExists) {
      try {
        accessSync(output, constants.W_OK);
      } catch {
        reasons.push('Output file exists but is not writable.');
      }
    } else {
      try {
        const dir = dirname(output);
        accessSync(dir, constants.W_OK);
        const probe = join(dir, `.codeckoala_write_test_${process.pid}_${Date.now()}`);
        const fd = openSync(probe, 'wx');
        closeSync(fd);
        unlinkSync(probe);
      } catch {
        reasons.push('Output directory is not writable.');
      }
    }
  }

  if (sanitizedArgs.some((t) => isBlockedProtocol(t))) {
    reasons.push('Blocked protocol, URL, or pipe usage detected.');
  }
  if (sanitizedArgs.some((t) => isBlockedDevice(t))) {
    reasons.push('Blocked device input detected.');
  }
  if (sanitizedArgs.some((t) => isBlockedFlag(t))) {
    reasons.push('Blocked file-writing debug flag detected.');
  }

  const allowed = reasons.length === 0;

  return { allowed, reasons, warnings, sanitizedArgs, outputExists };
};

export const injectOverwriteFlag = (args: string[], overwrite: boolean) => {
  const sanitized = stripOverwrite(args);
  const flag = overwrite ? '-y' : '-n';
  return [flag, ...sanitized];
};
