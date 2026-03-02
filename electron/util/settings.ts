import { existsSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { join } from 'path';
import { app } from 'electron';

export type Settings = {
  lastOutputDir?: string;
  openrouterApiKey?: string;
  openrouterDefaultModel?: string;
  dismissedMissingApiKeyBanner?: boolean;
  themeMode?: 'light' | 'dark';
};

const settingsPath = () => join(app.getPath('userData'), 'settings.json');

export const loadSettings = (): Settings => {
  const path = settingsPath();
  if (!existsSync(path)) return {};
  try {
    const raw = readFileSync(path, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed || {};
  } catch {
    return {};
  }
};

export const saveSettings = (settings: Settings) => {
  const path = settingsPath();
  const tempPath = `${path}.tmp`;
  writeFileSync(tempPath, JSON.stringify(settings, null, 2));
  renameSync(tempPath, path);
};
