export type ParseResult =
  | { ok: true; argv: string[]; command: string }
  | { ok: false; error: string };

export const parseCommand = (input: string): ParseResult => {
  if (input.includes('\n') || input.includes('\0')) {
    return { ok: false, error: 'Command contains newline or null byte.' };
  }

  let inSingle = false;
  let inDouble = false;
  let current = '';
  const tokens: string[] = [];

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];

    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }

    if (!inSingle && !inDouble && /\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }

    current += ch;
  }

  if (inSingle || inDouble) {
    return { ok: false, error: 'Unmatched quotes in command.' };
  }

  if (current.length > 0) tokens.push(current);

  if (tokens.length === 0) {
    return { ok: false, error: 'Empty command.' };
  }

  const first = tokens[0];
  if (first !== 'ffmpeg' && !first.endsWith('/ffmpeg') && !first.endsWith('\\ffmpeg')) {
    return { ok: false, error: 'Command must start with ffmpeg.' };
  }

  const argv = tokens.slice(1);
  return { ok: true, argv, command: input };
};
