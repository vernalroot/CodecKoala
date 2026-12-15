/// <reference types="vite/client" />
import type { GenerateResult, AttemptProgress } from '../../electron/llm/generateWithRepair';
import type { OpenRouterModel } from '../../electron/llm/openrouter';
import type { FFProbeSummary } from '../../electron/media/ffprobe';
import type { HistoryEntry } from '../../electron/history/store';
import type { Settings } from '../../electron/util/settings';
import type { ValidationResult } from '../../electron/ffmpeg/validateArgs';
import type { getRuntimeConfigStatus } from '../../electron/config/runtimeConfig';

type Files = { inputs: string[]; output: string; overwrite: boolean };
type Command = Files & { command: string };

declare global {
  interface Window {
    ckoala: {
      pathForFile: (file: File) => string;
      selectInputs: () => Promise<string[]>;
      selectOutput: (defaultPath: string) => Promise<string>;
      getModels: () => Promise<{ ok: boolean; models?: OpenRouterModel[]; error?: string }>;
      generateCommand: (payload: Files & {
        requestId: string; instruction: string; model: string; summaries: Record<string, FFProbeSummary>;
      }) => Promise<GenerateResult>;
      validateCommand: (payload: Command) => Promise<{ ok: boolean; validation?: ValidationResult; error?: string }>;
      runFfmpeg: (payload: Command & { confirmOverwrite?: string }) =>
        Promise<{ ok: boolean; canceled?: boolean; elapsed?: number; error?: string }>;
      cancelRun: () => Promise<{ ok: boolean }>;
      showExport: (path: string) => Promise<boolean>;
      buildPreview: (url: string) => Promise<string>;
      releasePreview: (url: string) => Promise<void>;
      getHistory: () => Promise<HistoryEntry[]>;
      addHistory: (entry: HistoryEntry) => Promise<HistoryEntry[]>;
      getSettings: () => Promise<Omit<Settings, 'openrouterApiKey'>>;
      setSettings: (settings: Partial<Settings>) => Promise<{ ok: boolean }>;
      getConfigStatus: () => Promise<ReturnType<typeof getRuntimeConfigStatus>>;
      saveOpenRouterSettings: (payload: { apiKey: string; defaultModel?: string }) => Promise<{ ok: boolean; error?: string }>;
      ffprobe: (path: string) => Promise<{ ok: true; summary: FFProbeSummary; url: string } | { ok: false; error: string }>;
      checkBinaries: () => Promise<{ ffmpeg: boolean; ffprobe: boolean }>;
      checkPath: (path: string) => Promise<{ exists: boolean }>;
      onFfmpegLog: (callback: (line: string) => void) => () => void;
      onGenerationProgress: (callback: (payload: AttemptProgress & { requestId: string }) => void) => () => void;
    };
  }
}
export {};
