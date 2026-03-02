declare global {
  interface Window {
    ckoala: {
      selectInputs: () => Promise<string[]>;
      selectOutput: (defaultPath: string) => Promise<string>;
      getModels: () => Promise<{ ok: boolean; models?: any[]; error?: string }>;
      generateCommand: (payload: any) => Promise<any>;
      validateCommand: (payload: any) => Promise<any>;
      runFfmpeg: (payload: any) => Promise<any>;
      cancelRun: () => Promise<{ ok: boolean }>;
      getHistory: () => Promise<any[]>;
      addHistory: (entry: any) => Promise<any[]>;
      getSettings: () => Promise<any>;
      setSettings: (settings: any) => Promise<{ ok: boolean }>;
      getConfigStatus: () => Promise<{ hasApiKey: boolean; maskedApiKey?: string; defaultModel?: string; apiKeySource?: 'settings' | 'env' | 'none' }>;
      saveOpenRouterSettings: (payload: { apiKey: string; defaultModel?: string }) => Promise<{ ok: boolean; error?: string }>;
      ffprobe: (path: string) => Promise<{ ok: boolean; summary?: any; error?: string }>;
      checkBinaries: () => Promise<{ ffmpeg: boolean; ffprobe: boolean }>;
      checkPath: (path: string) => Promise<{ exists: boolean }>;
      onFfmpegLog: (callback: (line: string) => void) => () => void;
      onFfmpegStatus: (callback: (payload: any) => void) => () => void;
      onGenerationProgress: (callback: (payload: any) => void) => () => void;
    };
  }
}

export {};
