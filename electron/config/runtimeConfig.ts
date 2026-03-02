import './env';
import { getEnvFallbackConfig } from './env';
import { loadSettings, saveSettings } from '../util/settings';

export type RuntimeConfig = {
  openrouterApiKey: string;
  openrouterDefaultModel: string;
  timeoutMs: number;
};

export const getRuntimeConfig = (): RuntimeConfig => {
  const env = getEnvFallbackConfig();
  const settings = loadSettings();

  return {
    openrouterApiKey: (settings.openrouterApiKey || env.openrouterApiKey || '').trim(),
    openrouterDefaultModel: (settings.openrouterDefaultModel || env.openrouterDefaultModel || '').trim(),
    timeoutMs: Number.isFinite(env.timeoutMs) && env.timeoutMs > 0 ? env.timeoutMs : 30000
  };
};

export const getRuntimeConfigStatus = () => {
  const env = getEnvFallbackConfig();
  const settings = loadSettings();
  const stored = (settings.openrouterApiKey || '').trim();
  const fallback = (env.openrouterApiKey || '').trim();

  return {
    hasApiKey: Boolean(stored || fallback),
    maskedApiKey: stored ? `••••${stored.slice(-4)}` : fallback ? '••••(env)' : '',
    defaultModel: (settings.openrouterDefaultModel || env.openrouterDefaultModel || '').trim(),
    apiKeySource: stored ? 'settings' : fallback ? 'env' : 'none'
  } as const;
};

export const saveOpenRouterSettings = (payload: { apiKey: string; defaultModel?: string }) => {
  const apiKey = (payload.apiKey || '').trim();
  const hasDefaultModel = typeof payload.defaultModel === 'string';
  const defaultModel = (payload.defaultModel || '').trim();
  if (!apiKey) {
    throw new Error('OpenRouter API key is required.');
  }

  const current = loadSettings();
  saveSettings({
    ...current,
    openrouterApiKey: apiKey,
    openrouterDefaultModel: hasDefaultModel ? defaultModel : current.openrouterDefaultModel || '',
    dismissedMissingApiKeyBanner: false
  });
};
