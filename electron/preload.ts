import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';
import { CHANNELS, EVENTS } from './ipc/channels';

const api = {
  pathForFile: (file: File) => webUtils.getPathForFile(file),
  buildPreview: (url: string) => ipcRenderer.invoke(CHANNELS.buildPreview, url),
  releasePreview: (url: string) => ipcRenderer.invoke(CHANNELS.releasePreview, url),
  showExport: (path: string) => ipcRenderer.invoke(CHANNELS.showExport, path),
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
    const listener = (_event: IpcRendererEvent, line: string) => callback(line);
    ipcRenderer.on(EVENTS.ffmpegLog, listener);
    return () => ipcRenderer.off(EVENTS.ffmpegLog, listener);
  },
  onGenerationProgress: (callback: (payload: any) => void) => {
    const listener = (_event: IpcRendererEvent, payload: unknown) => callback(payload);
    ipcRenderer.on(EVENTS.generationProgress, listener);
    return () => ipcRenderer.off(EVENTS.generationProgress, listener);
  }
};

contextBridge.exposeInMainWorld('ckoala', api);
