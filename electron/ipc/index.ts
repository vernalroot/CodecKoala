import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { spawn } from 'child_process';
import { CHANNELS, EVENTS } from './channels';
import { fetchModels } from '../llm/openrouter';
import { generateWithRepair } from '../llm/generateWithRepair';
import { parseCommand } from '../ffmpeg/parseCommand';
import { validateArgs, injectOverwriteFlag } from '../ffmpeg/validateArgs';
import { runFfmpeg, cancelFfmpeg, hasRunningJob } from '../ffmpeg/runJob';
import { addHistoryEntry, loadHistory } from '../history/store';
import { loadSettings, saveSettings } from '../util/settings';
import { addPreview, buildPreview, releasePreview } from '../media/preview';
import { runFFprobe } from '../media/ffprobe';
import { existsSync } from 'fs';
import { getRuntimeConfigStatus, saveOpenRouterSettings } from '../config/runtimeConfig';

let lastExport = '';
let mainWindow: BrowserWindow | null = null;
let ipcHandlersRegistered = false;

export const registerIpcHandlers = (window: BrowserWindow) => {
  mainWindow = window;
  if (ipcHandlersRegistered) return;
  ipcHandlersRegistered = true;

  const getDialogParent = () =>
    mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;

  ipcMain.handle(CHANNELS.selectInputs, async () => {
    const parent = getDialogParent();
    const result = parent
      ? await dialog.showOpenDialog(parent, {
          properties: ['openFile', 'multiSelections']
        })
      : await dialog.showOpenDialog({
          properties: ['openFile', 'multiSelections']
        });
    return result.canceled ? [] : result.filePaths;
  });

  ipcMain.handle(CHANNELS.selectOutput, async (_event, defaultPath: string) => {
    const parent = getDialogParent();
    const result = parent
      ? await dialog.showSaveDialog(parent, {
          defaultPath
        })
      : await dialog.showSaveDialog({
          defaultPath
        });
    return result.canceled ? '' : result.filePath || '';
  });

  ipcMain.handle(CHANNELS.getModels, async () => {
    const configStatus = getRuntimeConfigStatus();
    try {
      const models = await fetchModels();
      return { ok: true, models, defaultModel: configStatus.defaultModel };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Failed to fetch models.',
        errorCode: err?.code || 'models_fetch_failed',
        defaultModel: configStatus.defaultModel
      };
    }
  });

  ipcMain.handle(CHANNELS.generateCommand, async (_event, payload) => {
    const { model, instruction, inputs, output, summaries, overwrite, requestId } = payload;
    return generateWithRepair({
      model,
      instruction,
      inputs,
      output,
      summaries,
      overwrite,
      onProgress: (progress) => {
        getDialogParent()?.webContents.send(EVENTS.generationProgress, {
          requestId,
          ...progress
        });
      }
    });
  });

  ipcMain.handle(CHANNELS.validateCommand, async (_event, payload) => {
    const { command, inputs, output, overwrite } = payload;
    const parsed = parseCommand(command);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    const validation = validateArgs(parsed.argv, inputs, output, overwrite);
    return { ok: true, validation, argv: parsed.argv };
  });

  ipcMain.handle(CHANNELS.runFfmpeg, async (_event, payload) => {
    const { command, inputs, output, overwrite } = payload;
    if (hasRunningJob()) {
      return { ok: false, error: 'Another job is already running.' };
    }

    const parsed = parseCommand(command);
    if (!parsed.ok) return { ok: false, error: parsed.error };

    const validation = validateArgs(parsed.argv, inputs, output, overwrite);
    if (!validation.allowed) {
      return { ok: false, error: 'Validation blocked run.', validation };
    }

    if (validation.outputExists && payload.confirmOverwrite !== 'OVERWRITE') {
      return { ok: false, error: 'Confirm replacement of the existing file first.' };
    }
    const args = injectOverwriteFlag(validation.sanitizedArgs, validation.outputExists && overwrite);
    const started = Date.now();
    lastExport = '';
    return new Promise(resolve => {
      runFfmpeg(args, {
        onLog: line => getDialogParent()?.webContents.send(EVENTS.ffmpegLog, line),
        onExit: (code, signal) => {
          const canceled = signal === 'SIGINT' || signal === 'SIGKILL';
          const ok = code === 0 && !canceled && existsSync(output);
          if (ok) lastExport = output;
          resolve({
            ok, canceled, elapsed: (Date.now() - started) / 1000,
            error: ok ? undefined : canceled ? 'Export canceled.' : 'FFmpeg could not export the file. Check the log for details.'
          });
        }
      });
    });
  });

  ipcMain.handle(CHANNELS.showExport, (_event, path: string) => {
    if (!lastExport || path !== lastExport || !existsSync(lastExport)) return false;
    shell.showItemInFolder(lastExport);
    return true;
  });

  ipcMain.handle(CHANNELS.buildPreview, (_event, url: string) => buildPreview(url));
  ipcMain.handle(CHANNELS.releasePreview, (_event, url: string) => releasePreview(url));

  ipcMain.handle(CHANNELS.cancelRun, async () => {
    const canceled = cancelFfmpeg();
    return { ok: canceled };
  });

  ipcMain.handle(CHANNELS.getHistory, async () => {
    return loadHistory();
  });

  ipcMain.handle(CHANNELS.getSettings, async () => {
    const settings = loadSettings();
    const safeSettings = { ...settings };
    delete safeSettings.openrouterApiKey;
    return safeSettings;
  });

  ipcMain.handle(CHANNELS.setSettings, async (_event, settings) => {
    saveSettings({ ...loadSettings(), ...settings });
    return { ok: true };
  });

  ipcMain.handle(CHANNELS.getConfigStatus, async () => {
    return getRuntimeConfigStatus();
  });

  ipcMain.handle(CHANNELS.saveOpenRouterSettings, async (_event, payload) => {
    try {
      saveOpenRouterSettings(payload || {});
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Unable to save OpenRouter settings.' };
    }
  });

  ipcMain.handle(CHANNELS.ffprobe, async (_event, path: string) => {
    try {
      const summary = await runFFprobe(path);
      return { ok: true, summary, url: addPreview(path, summary.size) };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'ffprobe failed' };
    }
  });

  ipcMain.handle(CHANNELS.addHistory, async (_event, entry) => {
    return addHistoryEntry(entry);
  });

  ipcMain.handle(CHANNELS.checkBinaries, async () => {
    const check = (cmd: string) =>
      new Promise<boolean>((resolve) => {
        const proc = spawn(cmd, ['-version'], { shell: false });
        proc.on('error', () => resolve(false));
        proc.on('close', (code) => resolve(code === 0));
      });
    const ffmpeg = await check('ffmpeg');
    const ffprobe = await check('ffprobe');
    return { ffmpeg, ffprobe };
  });

  ipcMain.handle(CHANNELS.checkPath, async (_event, path: string) => {
    return { exists: Boolean(path && existsSync(path)) };
  });
};
