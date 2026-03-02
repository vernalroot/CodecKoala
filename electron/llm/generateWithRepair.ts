import { buildRepairPrompt, buildUserPrompt, systemPrompt } from './prompts';
import { chatCompletion } from './openrouter';
import { parseCommand } from '../ffmpeg/parseCommand';
import { validateArgs } from '../ffmpeg/validateArgs';
import { getRuntimeConfig } from '../config/runtimeConfig';

export type LlmJson = {
  command: string;
  explanation: string;
  assumptions: string[];
  warnings: string[];
};

export type GenerateResult = {
  success: boolean;
  attempts: number;
  attemptTrace: AttemptTrace[];
  parsed?: LlmJson;
  rawOutput?: string;
  error?: string;
  validation?: ReturnType<typeof validateArgs>;
  parseError?: string;
};

export type AttemptTrace = {
  attempt: number;
  phase: 'request' | 'parse' | 'schema' | 'command' | 'validation' | 'success';
  ok: boolean;
  reason?: string;
  rawOutput?: string;
};

export type AttemptProgress = {
  attempt: number;
  maxAttempts: number;
  isRepair: boolean;
};

const extractJsonCandidate = (raw: string) => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1).trim();
  }

  return trimmed;
};

const validateSchema = (obj: any): obj is LlmJson => {
  if (!obj || typeof obj !== 'object') return false;
  const keys = Object.keys(obj);
  const required = ['command', 'explanation', 'assumptions', 'warnings'];
  if (keys.length !== required.length) return false;
  if (!required.every((k) => keys.includes(k))) return false;
  if (typeof obj.command !== 'string') return false;
  if (typeof obj.explanation !== 'string') return false;
  if (!Array.isArray(obj.assumptions) || !obj.assumptions.every((v: any) => typeof v === 'string')) return false;
  if (!Array.isArray(obj.warnings) || !obj.warnings.every((v: any) => typeof v === 'string')) return false;
  return true;
};

export const generateWithRepair = async (params: {
  model: string;
  instruction: string;
  inputs: string[];
  output: string;
  summaries?: any;
  overwrite: boolean;
  onProgress?: (progress: AttemptProgress) => void;
}): Promise<GenerateResult> => {
  const baseTimeoutMs = getRuntimeConfig().timeoutMs;
  let attempts = 0;
  let lastOutput = '';
  let lastReasons: string[] = [];
  const attemptTrace: AttemptTrace[] = [];

  while (attempts < 3) {
    attempts += 1;

    const isRepair = attempts > 1;
    params.onProgress?.({ attempt: attempts, maxAttempts: 3, isRepair });
    const messages = [
      { role: 'system' as const, content: systemPrompt },
      {
        role: 'user' as const,
        content: isRepair
          ? buildRepairPrompt({
              instruction: params.instruction,
              inputs: params.inputs,
              output: params.output,
              blockedReasons: lastReasons.length ? lastReasons : ['Invalid JSON or schema.'],
              priorOutput: lastOutput
            })
          : buildUserPrompt({
              instruction: params.instruction,
              inputs: params.inputs,
              output: params.output,
              summaries: params.summaries
            })
      }
    ];

    let raw = '';
    const attemptTimeoutMs = attempts === 1 ? Math.round(baseTimeoutMs * 1.5) : baseTimeoutMs;
    try {
      raw = await chatCompletion(params.model, messages, { timeoutMs: attemptTimeoutMs });
    } catch (err: any) {
      const status = err?.status;
      if (status === 429) {
        attemptTrace.push({
          attempt: attempts,
          phase: 'request',
          ok: false,
          reason: 'OpenRouter rate limited (429).',
          rawOutput: raw || undefined
        });
        return { success: false, attempts, attemptTrace, rawOutput: raw, error: 'OpenRouter rate limited (429).' };
      }

      const isAbortError =
        err?.name === 'AbortError' ||
        err?.code === 'ABORT_ERR' ||
        `${err?.message || ''}`.toLowerCase().includes('aborted');
      const timeoutMs = attemptTimeoutMs;
      const timeoutSeconds = Math.max(1, Math.round(timeoutMs / 1000));
      const errorMessage = isAbortError ? `Request timed out (${timeoutSeconds}s).` : err?.message || 'OpenRouter error.';

      lastReasons = [errorMessage];
      lastOutput = raw || errorMessage;
      attemptTrace.push({
        attempt: attempts,
        phase: 'request',
        ok: false,
        reason: errorMessage,
        rawOutput: raw || undefined
      });

      if (attempts >= 3) {
        return { success: false, attempts, attemptTrace, rawOutput: lastOutput, error: errorMessage };
      }
      continue;
    }

    lastOutput = raw;

    let parsed: any;
    try {
      const jsonCandidate = extractJsonCandidate(raw);
      parsed = JSON.parse(jsonCandidate);
    } catch (err: any) {
      lastReasons = ['JSON parse failed.'];
      attemptTrace.push({
        attempt: attempts,
        phase: 'parse',
        ok: false,
        reason: err?.message || 'Parse error.',
        rawOutput: raw
      });
      if (attempts >= 3) {
        return {
          success: false,
          attempts,
          attemptTrace,
          rawOutput: raw,
          parseError: err?.message || 'Parse error.'
        };
      }
      continue;
    }

    if (!validateSchema(parsed)) {
      lastReasons = ['JSON schema invalid or extra keys found.'];
      attemptTrace.push({
        attempt: attempts,
        phase: 'schema',
        ok: false,
        reason: 'JSON schema invalid or extra keys found.',
        rawOutput: raw
      });
      if (attempts >= 3) {
        return { success: false, attempts, attemptTrace, rawOutput: raw, error: 'Schema validation failed.' };
      }
      continue;
    }

    const parsedCommand = parseCommand(parsed.command);
    if (!parsedCommand.ok) {
      lastReasons = [parsedCommand.error];
      attemptTrace.push({
        attempt: attempts,
        phase: 'command',
        ok: false,
        reason: parsedCommand.error,
        rawOutput: raw
      });
      if (attempts >= 3) {
        return {
          success: false,
          attempts,
          attemptTrace,
          rawOutput: raw,
          error: parsedCommand.error
        };
      }
      continue;
    }

    const validation = validateArgs(parsedCommand.argv, params.inputs, params.output, params.overwrite);
    if (!validation.allowed) {
      lastReasons = validation.reasons;
      attemptTrace.push({
        attempt: attempts,
        phase: 'validation',
        ok: false,
        reason: validation.reasons.join(' | ') || 'Validation failed.',
        rawOutput: raw
      });
      if (attempts >= 3) {
        return {
          success: false,
          attempts,
          attemptTrace,
          rawOutput: raw,
          parsed,
          validation,
          error: 'Validation failed.'
        };
      }
      continue;
    }

    return {
      success: true,
      attempts,
      attemptTrace: [
        ...attemptTrace,
        {
          attempt: attempts,
          phase: 'success',
          ok: true
        }
      ],
      parsed,
      rawOutput: raw,
      validation
    };
  }

  return {
    success: false,
    attempts,
    attemptTrace,
    rawOutput: lastOutput,
    error: lastReasons[0] || 'Failed to generate a valid command.'
  };
};
