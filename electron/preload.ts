import { contextBridge, ipcRenderer } from 'electron';
import { CHANNELS, EVENTS } from './ipc/channels';

const api = {
  selectInputs: () => ipcRenderer.invoke(CHANNELS.selectInputs),
  selectOutput: (defaultPath: string) => ipcRenderer.invoke(CHANNELS.selectOutput, defaultPath),
  getModels: () => ipcRenderer.invoke(CHANNELS.getModels),
  generateCommand: (payload: any) => ipcRenderer.invoke(CHANNELS.generateCommand, payload),
  validateCommand: (payload: any) => ipcRenderer.invoke(CHANNELS.validateCommand, payload),
  runFfmpeg: (payload: any) => ipcRenderer.invoke(CHANNELS.runFfmpeg, payload),
  cancelRun: () => ipcRenderer.invoke(CHANNELS.cancelRun),
  getHistory: () => ipcRenderer.invoke(CHANNELS.getHistory),
  addHistory: (entry: any) => ipcRenderer.invoke(CHANNELS.addHistory, entry),
  getSettings: () => ipcRenderer.invoke(CHANNELS.getSettings),
  setSettings: (settings: any) => ipcRenderer.invoke(CHANNELS.setSettings, settings),
  getConfigStatus: () => ipcRenderer.invoke(CHANNELS.getConfigStatus),
  saveOpenRouterSettings: (payload: { apiKey: string; defaultModel?: string }) =>
    ipcRenderer.invoke(CHANNELS.saveOpenRouterSettings, payload),
  ffprobe: (path: string) => ipcRenderer.invoke(CHANNELS.ffprobe, path),
  checkBinaries: () => ipcRenderer.invoke(CHANNELS.checkBinaries),
  checkPath: (path: string) => ipcRenderer.invoke(CHANNELS.checkPath, path),
  onFfmpegLog: (callback: (line: string) => void) => {
    ipcRenderer.on(EVENTS.ffmpegLog, (_event, line) => callback(line));
    return () => ipcRenderer.removeAllListeners(EVENTS.ffmpegLog);
  },
  onFfmpegStatus: (callback: (payload: any) => void) => {
    ipcRenderer.on(EVENTS.ffmpegStatus, (_event, payload) => callback(payload));
    return () => ipcRenderer.removeAllListeners(EVENTS.ffmpegStatus);
  },
  onGenerationProgress: (callback: (payload: any) => void) => {
    ipcRenderer.on(EVENTS.generationProgress, (_event, payload) => callback(payload));
    return () => ipcRenderer.removeAllListeners(EVENTS.generationProgress);
  }
};

contextBridge.exposeInMainWorld('ckoala', api);
