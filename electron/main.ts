import { app, BrowserWindow } from 'electron';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import './config/env';
import { registerIpcHandlers } from './ipc';

const __dirname = dirname(fileURLToPath(import.meta.url));
const env = process.env;
const hasFlag = (next: string, legacy: string) => env[next] === '1' || env[legacy] === '1';
const envValue = (next: string, legacy: string) => env[next] || env[legacy];

if (env.ELECTRON_DISABLE_SANDBOX === '1' || hasFlag('CODECKOALA_NO_SANDBOX', 'VIBEFFMPEG_NO_SANDBOX')) {
  app.commandLine.appendSwitch('no-sandbox');
}

if (hasFlag('CODECKOALA_DISABLE_SHM', 'VIBEFFMPEG_DISABLE_SHM')) {
  app.commandLine.appendSwitch('disable-dev-shm-usage');
}

if (hasFlag('CODECKOALA_DISABLE_GPU', 'VIBEFFMPEG_DISABLE_GPU')) {
  app.commandLine.appendSwitch('disable-gpu');
}

const diskCacheDir = envValue('CODECKOALA_DISK_CACHE_DIR', 'VIBEFFMPEG_DISK_CACHE_DIR');
if (diskCacheDir) {
  app.commandLine.appendSwitch('disk-cache-dir', diskCacheDir);
}

const userDataDir = envValue('CODECKOALA_USER_DATA_DIR', 'VIBEFFMPEG_USER_DATA_DIR');
if (userDataDir) {
  app.setPath('userData', userDataDir);
}

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1440,
    height: 830,
    minWidth: 1200,
    minHeight: 760,
    backgroundColor: '#0f0f12',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: join(__dirname, '../preload/preload.cjs')
    }
  });

  const devUrl = process.env.ELECTRON_RENDERER_URL || process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(devUrl);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'));
  }

  registerIpcHandlers(win);
};

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
