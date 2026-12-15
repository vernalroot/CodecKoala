export const CHANNELS = {
  selectInputs: 'ckoala:select-inputs',
  selectOutput: 'ckoala:select-output',
  getModels: 'ckoala:get-models',
  generateCommand: 'ckoala:generate-command',
  validateCommand: 'ckoala:validate-command',
  runFfmpeg: 'ckoala:run-ffmpeg',
  cancelRun: 'ckoala:cancel-run',
  getHistory: 'ckoala:get-history',
  getSettings: 'ckoala:get-settings',
  setSettings: 'ckoala:set-settings',
  getConfigStatus: 'ckoala:get-config-status',
  saveOpenRouterSettings: 'ckoala:save-openrouter-settings',
  buildPreview: 'ckoala:build-preview',
  releasePreview: 'ckoala:release-preview',
  showExport: 'ckoala:show-export',
  ffprobe: 'ckoala:ffprobe',
  addHistory: 'ckoala:add-history',
  checkBinaries: 'ckoala:check-binaries',
  checkPath: 'ckoala:check-path'
} as const;

export const EVENTS = {
  ffmpegLog: 'ckoala:ffmpeg-log',
  generationProgress: 'ckoala:generation-progress'
} as const;
