import { useEffect, useRef, useState } from 'react';
import type { OpenRouterModel } from '../../electron/llm/openrouter';
import type { Config, Theme } from './components/Dialogs';

const api = window.ckoala;

export function usePreferences() {
  const [config, setConfig] = useState<Config>({ hasApiKey: false, maskedApiKey: '', defaultModel: '', apiKeySource: 'none' });
  const [model, setModel] = useState('');
  const [models, setModels] = useState<OpenRouterModel[]>([]);
  const [modelError, setModelError] = useState('');
  const [theme, setTheme] = useState<Theme>('dark');
  const [auto, setAuto] = useState(false);
  const [directory, setDirectory] = useState('');
  const [warning, setWarning] = useState('');
  const sequence = useRef(0);

  const refresh = async () => {
    const id = ++sequence.current;
    const status = await api.getConfigStatus();
    if (id !== sequence.current) return;
    setConfig(status);
    setModel(status.defaultModel);
    setModels([]);
    setModelError('');
    if (!status.hasApiKey) return;
    const response = await api.getModels();
    if (id !== sequence.current) return;
    setModels(response.models || []);
    setModelError(response.error || '');
    setModel(status.defaultModel || response.models?.[0]?.id || '');
  };

  useEffect(() => {
    api.getSettings().then(settings => {
      setTheme(settings.themeMode || 'dark');
      setDirectory(settings.lastOutputDir || '');
    }).catch(e => setWarning(String(e)));
    refresh().catch(e => setModelError(String(e)));
    api.checkBinaries().then(binaries => {
      if (!binaries.ffmpeg || !binaries.ffprobe) setWarning('Install FFmpeg and ffprobe, then restart CodecKoala.');
    }).catch(e => setWarning(String(e)));
  }, []);

  const apply = async (theme: Theme, model: string, auto: boolean) => {
    setTheme(theme);
    setModel(model);
    setAuto(auto);
    refresh().catch(e => setModelError(String(e)));
  };

  const remember = (dir: string) => {
    setDirectory(dir);
    api.setSettings({ lastOutputDir: dir }).catch(e => setWarning(String(e)));
  };

  return { config, model, modelError, models, theme, auto, directory, remember, warning, apply };
}
