import { existsSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { join } from 'path';
import { app } from 'electron';

export type HistoryEntry = {
  id: string;
  createdAt: string;
  status: 'success' | 'failed' | 'canceled';
  instruction: string;
  model: string;
  inputs: string[];
  output: string;
  command?: string;
  explanation?: string;
  assumptions?: string[];
  warnings?: string[];
  error?: string;
  rawLlmOutput?: string;
  generationAttempts?: number;
  firstAttemptSuccess?: boolean;
  firstFailureReason?: string;
  attemptTrace?: Array<{
    attempt: number;
    phase: 'request' | 'parse' | 'schema' | 'command' | 'validation' | 'success';
    ok: boolean;
    reason?: string;
  }>;
};

const maxEntries = 100;

const historyPath = () => join(app.getPath('userData'), 'history.json');

export const loadHistory = (): HistoryEntry[] => {
  const path = historyPath();
  if (!existsSync(path)) return [];
  try {
    const raw = readFileSync(path, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as HistoryEntry[];
    return [];
  } catch {
    return [];
  }
};

export const saveHistory = (entries: HistoryEntry[]) => {
  const path = historyPath();
  const tempPath = `${path}.tmp`;
  const trimmed = entries.slice(0, maxEntries);
  writeFileSync(tempPath, JSON.stringify(trimmed, null, 2));
  renameSync(tempPath, path);
};

export const addHistoryEntry = (entry: HistoryEntry) => {
  const existing = loadHistory();
  const next = [entry, ...existing].slice(0, maxEntries);
  saveHistory(next);
  return next;
};
