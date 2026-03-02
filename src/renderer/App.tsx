import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import InputsList, { InputItem } from './components/InputsList';
import OutputPicker from './components/OutputPicker';
import { ModelOption } from './components/ModelPicker';
import PromptBox from './components/PromptBox';
import PreviewPanel from './components/PreviewPanel';
import LogsPanel from './components/LogsPanel';
import HistoryPanel from './components/HistoryPanel';
import type { HistoryEntry } from './components/HistoryDrawer';

const makeId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const getDir = (path: string) => {
  const match = path.match(/^(.*)[\\/]/);
  return match ? match[1] : '';
};

const getBase = (path: string) => {
  const base = path.split(/[\\/]/).pop() || '';
  return base.replace(/\.[^.]+$/, '');
};

type ConfigStatus = {
  hasApiKey: boolean;
  maskedApiKey?: string;
  defaultModel?: string;
  apiKeySource?: 'settings' | 'env' | 'none';
};

type ModelsResponse = {
  ok: boolean;
  models?: any[];
  error?: string;
  errorCode?: string;
  defaultModel?: string;
};

type AttemptTraceItem = {
  attempt: number;
  phase: 'request' | 'parse' | 'schema' | 'command' | 'validation' | 'success';
  ok: boolean;
  reason?: string;
  rawOutput?: string;
};

type ThemeMode = 'light' | 'dark';

const App: React.FC = () => {
  type RunState = 'idle' | 'generating' | 'ready' | 'running' | 'success' | 'failed' | 'canceled';
  const [inputs, setInputs] = useState<InputItem[]>([]);
  const [output, setOutput] = useState('');
  const [outputTouched, setOutputTouched] = useState(false);
  const [extension, setExtension] = useState('mp4');
  const [overwrite, setOverwrite] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [models, setModels] = useState<ModelOption[]>([]);
  const [modelLoadError, setModelLoadError] = useState<string | undefined>(undefined);
  const [selectedModel, setSelectedModel] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [useCustomModel, setUseCustomModel] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [attemptTrace, setAttemptTrace] = useState<AttemptTraceItem[]>([]);
  const [command, setCommand] = useState('');
  const [llmExplanation, setLlmExplanation] = useState<string | undefined>(undefined);
  const [llmAssumptions, setLlmAssumptions] = useState<string[] | undefined>(undefined);
  const [llmWarnings, setLlmWarnings] = useState<string[] | undefined>(undefined);
  const [validation, setValidation] = useState<any | undefined>(undefined);
  const [blockedReasons, setBlockedReasons] = useState<string[] | undefined>(undefined);
  const [rawOutput, setRawOutput] = useState<string | undefined>(undefined);
  const [lastRawOutput, setLastRawOutput] = useState<string | undefined>(undefined);
  const [editMode, setEditMode] = useState(false);
  const [autoRun, setAutoRun] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [panel, setPanel] = useState<'preview' | 'logs' | 'history'>('preview');
  const [logs, setLogs] = useState<string[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const [running, setRunning] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmOverwriteText, setConfirmOverwriteText] = useState('');
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [binaryWarning, setBinaryWarning] = useState<string | undefined>(undefined);
  const [lastOutputDir, setLastOutputDir] = useState<string | undefined>(undefined);
  const [outputExists, setOutputExists] = useState(false);
  const [runState, setRunState] = useState<RunState>('idle');
  const [configStatus, setConfigStatus] = useState<ConfigStatus>({ hasApiKey: false, apiKeySource: 'none' });
  const [showApiKeyBanner, setShowApiKeyBanner] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showApiKeyEditor, setShowApiKeyEditor] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [defaultModelInput, setDefaultModelInput] = useState('');
  const [apiKeySaveError, setApiKeySaveError] = useState<string | undefined>(undefined);
  const [apiKeySaveSuccess, setApiKeySaveSuccess] = useState<string | undefined>(undefined);
  const [savingApiKey, setSavingApiKey] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const activeGenerationRequestIdRef = useRef('');

  const selectedModelId = useCustomModel ? customModel : selectedModel;

  const summaries = useMemo(() => {
    const map: Record<string, any> = {};
    inputs.forEach((input) => {
      if (input.summary) map[input.path] = input.summary;
    });
    return map;
  }, [inputs]);

  const applyModelDefaults = (modelResp: ModelsResponse) => {
    if (!modelResp.models) return;
    setModels(modelResp.models);

    const defaultModel = modelResp.defaultModel || '';
    if (defaultModel) {
      const exists = modelResp.models.some((model: any) => model.id === defaultModel);
      if (exists) {
        setUseCustomModel(false);
        setSelectedModel(defaultModel);
      } else {
        setUseCustomModel(true);
        setCustomModel(defaultModel);
      }
      return;
    }

    if (modelResp.models.length > 0) {
      setUseCustomModel(false);
      setSelectedModel((prev) => prev || modelResp.models?.[0]?.id || '');
    }
  };

  const loadModels = async () => {
    const modelResp = (await window.ckoala.getModels()) as ModelsResponse;
    if (modelResp.ok && modelResp.models) {
      setModelLoadError(undefined);
      applyModelDefaults(modelResp);
      return true;
    }

    setModels([]);
    if (modelResp.errorCode === 'missing_api_key') {
      setModelLoadError('Add your OpenRouter API key to load models and generate commands.');
    } else {
      setModelLoadError(modelResp.error || 'Unable to load models.');
    }
    setUseCustomModel(true);
    return false;
  };

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const entries = await window.ckoala.getHistory();
      setHistoryEntries(entries);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const status = await window.ckoala.getConfigStatus();
      setConfigStatus(status);
      setDefaultModelInput(status.defaultModel || '');
      const settings = await window.ckoala.getSettings();
      if (settings?.lastOutputDir) setLastOutputDir(settings.lastOutputDir);
      setThemeMode(settings?.themeMode === 'dark' ? 'dark' : 'light');
      const dismissed = Boolean(settings?.dismissedMissingApiKeyBanner);
      setShowApiKeyBanner(!status.hasApiKey && !dismissed);
      setShowApiKeyEditor(!status.hasApiKey);

      await loadModels();

      const binaries = await window.ckoala.checkBinaries();
      if (!binaries.ffmpeg || !binaries.ffprobe) {
        setBinaryWarning('ffmpeg or ffprobe not found in PATH. The app will still run, but actions may fail.');
      }
    };

    init();

    const offLog = window.ckoala.onFfmpegLog((line) => {
      setLogs((prev) => [...prev, line]);
    });
    const offStatus = window.ckoala.onFfmpegStatus((payload) => {
      setRunning(false);
      if (payload?.signal === 'SIGKILL' || payload?.signal === 'SIGINT') {
        setRunState('canceled');
        addHistory('canceled', 'Canceled by user');
      } else if (payload?.code === 0) {
        setRunState('success');
        addHistory('success');
      } else {
        setRunState('failed');
        addHistory('failed', 'ffmpeg exited with error', lastRawOutput);
      }
    });
    const offGenerationProgress = window.ckoala.onGenerationProgress((payload) => {
      if (!payload || payload.requestId !== activeGenerationRequestIdRef.current) return;
      setAttempts(payload.attempt || 0);
    });

    return () => {
      offLog();
      offStatus();
      offGenerationProgress();
    };
  }, [lastRawOutput]);

  useEffect(() => {
    const handleDrop = (event: DragEvent) => {
      event.preventDefault();
      const files = Array.from(event.dataTransfer?.files || []);
      const paths = files.map((f: any) => f.path).filter(Boolean);
      addInputs(paths);
    };

    const handleDragOver = (event: DragEvent) => {
      event.preventDefault();
    };

    window.addEventListener('drop', handleDrop);
    window.addEventListener('dragover', handleDragOver);

    return () => {
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('dragover', handleDragOver);
    };
  }, [inputs]);

  useEffect(() => {
    document.body.dataset.theme = themeMode;
  }, [themeMode]);

  useEffect(() => {
    if (!settingsOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSettingsOpen(false);
        setShowApiKeyEditor(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [settingsOpen]);

  useEffect(() => {
    if (command) handleValidate(command);
  }, [overwrite, output, inputs]);

  const suggestOutput = (inputsList: InputItem[], ext: string) => {
    if (outputTouched) return;
    const first = inputsList[0];
    if (!first) return;
    const baseName = getBase(first.path);
    const dir = lastOutputDir || getDir(first.path);
    if (!dir) return;
    const suggested = `${dir}/${baseName}.koalaed.${ext}`;
    setOutput(suggested);
  };

  useEffect(() => {
    suggestOutput(inputs, extension);
  }, [inputs, extension, lastOutputDir]);

  useEffect(() => {
    const check = async () => {
      if (!output) {
        setOutputExists(false);
        return;
      }
      const res = await window.ckoala.checkPath(output);
      setOutputExists(res.exists);
    };
    check();
  }, [output]);

  const addInputs = async (paths: string[]) => {
    if (!paths.length) return;
    const newPaths = paths.filter((path) => !inputs.find((input) => input.path === path));
    if (!newPaths.length) return;

    const limited = [...inputs, ...newPaths.map((path) => ({ id: makeId(), path }))].slice(0, 4);
    setInputs(limited);

    for (const path of newPaths.slice(0, 4 - inputs.length)) {
      const res = await window.ckoala.ffprobe(path);
      setInputs((prev) =>
        prev.map((item) =>
          item.path === path
            ? {
                ...item,
                summary: res.ok ? res.summary : undefined,
                error: res.ok ? undefined : res.error
              }
            : item
        )
      );
    }
  };

  const handleAddInput = async () => {
    const paths = await window.ckoala.selectInputs();
    addInputs(paths);
  };

  const handleRemoveInput = (id: string) => {
    setInputs((prev) => prev.filter((input) => input.id !== id));
  };

  const handleReorder = (from: number, to: number) => {
    setInputs((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const handlePickOutput = async () => {
    const defaultPath = output || '';
    const selected = await window.ckoala.selectOutput(defaultPath);
    if (selected) {
      setOutputTouched(true);
      setOutput(selected);
      const selectedExt = selected.split('.').pop() || '';
      if (['mp4', 'mov', 'mkv', 'webm'].includes(selectedExt)) setExtension(selectedExt);
      const dir = getDir(selected);
      if (dir) {
        setLastOutputDir(dir);
        window.ckoala.setSettings({ lastOutputDir: dir });
      }
    }
  };

  const dismissApiKeyBanner = async () => {
    setShowApiKeyBanner(false);
    setApiKeySaveError(undefined);
    setApiKeySaveSuccess(undefined);
    await window.ckoala.setSettings({ dismissedMissingApiKeyBanner: true });
  };

  const handleSaveApiKey = async () => {
    setApiKeySaveError(undefined);
    setApiKeySaveSuccess(undefined);
    const trimmedKey = apiKeyInput.trim();
    if (!trimmedKey) {
      setApiKeySaveError('Enter an OpenRouter API key before saving.');
      return;
    }

    setSavingApiKey(true);
    const res = await window.ckoala.saveOpenRouterSettings({
      apiKey: trimmedKey,
      defaultModel: defaultModelInput.trim()
    });
    setSavingApiKey(false);

    if (!res.ok) {
      setApiKeySaveError(res.error || 'Unable to save API key.');
      return;
    }

    const status = await window.ckoala.getConfigStatus();
    setConfigStatus(status);
    setApiKeyInput('');
    setShowApiKeyBanner(false);
    setShowApiKeyEditor(false);
    setApiKeySaveSuccess('OpenRouter settings saved.');
    await loadModels();
  };

  const handleRemoveApiKey = async () => {
    setApiKeySaveError(undefined);
    setApiKeySaveSuccess(undefined);
    await window.ckoala.setSettings({ openrouterApiKey: '', openrouterDefaultModel: '' });
    const status = await window.ckoala.getConfigStatus();
    setConfigStatus(status);
    setShowApiKeyEditor(true);
    setDefaultModelInput('');
    setShowApiKeyBanner(true);
    await loadModels();
  };

  const resetPreview = () => {
    setCommand('');
    setLlmExplanation(undefined);
    setLlmAssumptions(undefined);
    setLlmWarnings(undefined);
    setValidation(undefined);
    setBlockedReasons(undefined);
    setRawOutput(undefined);
    setAttempts(0);
    setAttemptTrace([]);
    setRunState('idle');
  };

  const handleGenerate = async () => {
    resetPreview();
    if (!instruction.trim()) return;
    if (!inputs.length || !output) return;
    setIsGenerating(true);
    setRunState('generating');
    const requestId = makeId();
    activeGenerationRequestIdRef.current = requestId;

    const result = await window.ckoala.generateCommand({
      requestId,
      model: selectedModelId,
      instruction,
      inputs: inputs.map((i) => i.path),
      output,
      summaries,
      overwrite
    });
    if (activeGenerationRequestIdRef.current === requestId) {
      activeGenerationRequestIdRef.current = '';
    }

    setAttempts(result.attempts || 0);
    setAttemptTrace(result.attemptTrace || []);
    setLastRawOutput(result.rawOutput);
    setIsGenerating(false);

    if (result.success && result.parsed) {
      setCommand(result.parsed.command);
      setLlmExplanation(result.parsed.explanation);
      setLlmAssumptions(result.parsed.assumptions);
      setLlmWarnings(result.parsed.warnings);
      setValidation(result.validation);
      setBlockedReasons(undefined);
      setRawOutput(undefined);
      setRunState(result.validation?.allowed ? 'ready' : 'failed');
      if (autoRun && result.validation?.allowed && !editMode) {
        handleRun(result.parsed.command, result.validation);
      }
    } else {
      setRawOutput(result.rawOutput);
      setBlockedReasons(result.validation?.reasons || [result.error || 'Generation failed.']);
      setValidation(result.validation);
      setRunState('failed');
      addHistory('failed', result.error || 'Generation failed', result.rawOutput);
    }
  };

  const handleValidate = async (cmd: string) => {
    const res = await window.ckoala.validateCommand({
      command: cmd,
      inputs: inputs.map((i) => i.path),
      output,
      overwrite
    });
    if (res.ok) {
      setValidation(res.validation);
      setBlockedReasons(res.validation?.reasons || []);
    } else {
      setValidation(undefined);
      setBlockedReasons([res.error]);
    }
  };

  const handleRun = async (cmd?: string, validationOverride?: any) => {
    const toRun = cmd || command;
    const currentValidation = validationOverride || validation;
    if (!toRun || !currentValidation?.allowed) return;

    if (!autoRun) {
      setConfirmOverwriteText('');
      setShowConfirm(true);
      return;
    }

    setPanel('logs');
    setLogs([]);
    setRunning(true);
    setRunState('running');

    const res = await window.ckoala.runFfmpeg({
      command: toRun,
      inputs: inputs.map((i) => i.path),
      output,
      overwrite
    });

    if (!res.ok) {
      setRunning(false);
      setRunState('failed');
      addHistory('failed', res.error, lastRawOutput);
    }
  };

  const confirmRun = async () => {
    if (overwrite && resolvedOutputExists && confirmOverwriteText !== 'OVERWRITE') {
      return;
    }
    setShowConfirm(false);
    setPanel('logs');
    setLogs([]);
    setRunning(true);
    setRunState('running');

    const res = await window.ckoala.runFfmpeg({
      command,
      inputs: inputs.map((i) => i.path),
      output,
      overwrite
    });

    if (!res.ok) {
      setRunning(false);
      setRunState('failed');
      addHistory('failed', res.error, lastRawOutput);
    }
  };

  const addHistory = async (status: HistoryEntry['status'], error?: string, raw?: string) => {
    const didSucceedOnFirstAttempt = attempts === 1 && attemptTrace.some((item) => item.ok && item.phase === 'success');
    const firstFailedAttempt = attemptTrace.find((item) => !item.ok);
    const entry: HistoryEntry = {
      id: makeId(),
      createdAt: new Date().toISOString(),
      status,
      instruction,
      model: selectedModelId,
      inputs: inputs.map((i) => i.path),
      output,
      command,
      explanation: llmExplanation,
      assumptions: llmAssumptions,
      warnings: llmWarnings,
      error,
      rawLlmOutput: raw,
      generationAttempts: attempts > 0 ? attempts : undefined,
      firstAttemptSuccess: attempts > 0 ? didSucceedOnFirstAttempt : undefined,
      firstFailureReason: firstFailedAttempt?.reason,
      attemptTrace:
        attemptTrace.length > 0
          ? attemptTrace.map((item) => ({
              attempt: item.attempt,
              phase: item.phase,
              ok: item.ok,
              reason: item.reason
            }))
          : undefined
    };
    const updated = await window.ckoala.addHistory(entry);
    setHistoryEntries(updated);
  };

  useEffect(() => {
    if (panel === 'history') {
      loadHistory();
    }
  }, [panel, loadHistory]);

  const copyLogs = () => {
    const text = logs.join('\n');
    navigator.clipboard.writeText(text);
  };

  const openSettings = () => {
    setApiKeySaveError(undefined);
    setApiKeySaveSuccess(undefined);
    setApiKeyInput('');
    setShowApiKeyEditor(!configStatus.hasApiKey);
    setSettingsOpen(true);
  };

  const handleThemeModeChange = (mode: ThemeMode) => {
    setThemeMode(mode);
    window.ckoala.setSettings({ themeMode: mode });
  };

  const resolvedOutputExists = outputExists || validation?.outputExists || false;
  const stateMeta: Record<RunState, { label: string; tone: string }> = {
    idle: { label: 'Idle', tone: 'neutral' },
    generating: { label: 'Generating', tone: 'info pulse' },
    ready: { label: 'Ready', tone: 'ok' },
    running: { label: 'Running FFmpeg', tone: 'info pulse' },
    success: { label: 'Success', tone: 'ok' },
    failed: { label: 'Failed', tone: 'danger' },
    canceled: { label: 'Canceled', tone: 'warn' }
  };
  const currentState = stateMeta[runState];
  const canGenerate = !!instruction && !!inputs.length && !!output && !isGenerating;
  const canRun = !!validation?.allowed && !running && !!command;
  const overwriteConfirmRequired = overwrite && resolvedOutputExists;
  const overwriteConfirmed = !overwriteConfirmRequired || confirmOverwriteText === 'OVERWRITE';
  const generationHint =
    runState === 'generating'
      ? `Generating (attempt ${Math.max(1, attempts)}/3)...`
      : canGenerate
      ? 'Ready to generate command'
      : 'Add inputs, output, and instruction to enable Generate';

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand-block">
          <h1>CodecKoala</h1>
          <p className="subtitle">Describe it. Koala's on it.</p>
        </div>
        <div className="topbar-actions">
          <div className={`status-chip ${currentState.tone}`} aria-live="polite">
            {currentState.label}
          </div>
          <button className="button ghost settings-button" onClick={openSettings}>Settings</button>
        </div>
      </header>

      {showApiKeyBanner ? (
        <div className="banner banner-warning">
          <div className="banner-content">
            <strong>OpenRouter API key required</strong>
            <span>
              Add your key in-app to load models and generate commands.
              {configStatus.apiKeySource === 'env' ? ' (A development .env key is already available.)' : ''}
            </span>
          </div>
          <div className="banner-actions">
            <button className="button secondary" onClick={openSettings}>
              Open Settings
            </button>
            <button className="button ghost" onClick={dismissApiKeyBanner}>
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      {binaryWarning ? <div className="banner">{binaryWarning}</div> : null}

      <main className="layout">
        <div className="left">
          <InputsList inputs={inputs} onAdd={handleAddInput} onRemove={handleRemoveInput} onReorder={handleReorder} />
          <OutputPicker
            output={output}
            outputExists={resolvedOutputExists}
            overwrite={overwrite}
            extension={extension}
            onPick={handlePickOutput}
            onChangeExtension={setExtension}
            onToggleOverwrite={setOverwrite}
          />
        </div>

        <div className="center">
          <PromptBox value={instruction} onChange={setInstruction} />

          <section className="panel actions">
            <div className="actions-header">
              <div className="actions-header-row">
                <div className="actions-title">Workflow Controls</div>
                <div className="attempt-badge">Repair loop: {attempts}/3</div>
              </div>
              <div className="actions-status-row">
                <div className={`status-chip ${currentState.tone}`}>{currentState.label}</div>
                <div className={`mini-hint ${runState === 'generating' || canGenerate ? '' : 'is-dim'}`}>
                  {generationHint}
                </div>
              </div>
            </div>
            <div className="toggle-row">
              <label className="toggle">
                <input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} />
                <span>Auto-run when valid</span>
              </label>
              <label className="toggle">
                <input type="checkbox" checked={panel === 'logs'} onChange={(e) => setPanel(e.target.checked ? 'logs' : 'preview')} />
                <span>Show Output</span>
              </label>
            </div>
            <div className="button-row">
              <button className="button" onClick={handleGenerate} disabled={!canGenerate}>
                {isGenerating ? (
                  <>
                    <span className="spinner" />
                    Generating...
                  </>
                ) : (
                  'Generate'
                )}
              </button>
              <button className="button secondary" onClick={() => handleValidate(command)} disabled={!command}>
                Validate
              </button>
              <button className="button success" onClick={() => handleRun()} disabled={!canRun}>
                Run
              </button>
              <button className="button danger ghost" onClick={() => window.ckoala.cancelRun()} disabled={!running}>
                Cancel
              </button>
            </div>
          </section>
        </div>

        <div className="right">
          <div className="panel-switch" role="tablist" aria-label="Right panel">
            <button className={panel === 'preview' ? 'button switch-active' : 'button ghost switch-idle'} onClick={() => setPanel('preview')}>
              Review
            </button>
            <button className={panel === 'logs' ? 'button switch-active' : 'button ghost switch-idle'} onClick={() => setPanel('logs')}>
              Output
            </button>
            <button className={panel === 'history' ? 'button switch-active' : 'button ghost switch-idle'} onClick={() => setPanel('history')}>
              History
            </button>
          </div>

          {panel === 'preview' ? (
            <PreviewPanel
              attempts={attempts || 0}
              attemptTrace={attemptTrace}
              command={command}
              explanation={llmExplanation}
              assumptions={llmAssumptions}
              warnings={llmWarnings}
              validation={validation}
              blockedReasons={blockedReasons}
              rawOutput={rawOutput}
              editMode={editMode}
              onToggleEdit={(value) => {
                setEditMode(value);
                if (!value) handleValidate(command);
              }}
              onEdit={(value) => {
                setCommand(value);
                handleValidate(value);
              }}
            />
          ) : panel === 'logs' ? (
            <LogsPanel
              logs={logs}
              autoScroll={autoScroll}
              onToggleAutoScroll={setAutoScroll}
              onCopy={copyLogs}
              running={running}
            />
          ) : (
            <HistoryPanel entries={historyEntries} loading={historyLoading} onRefresh={loadHistory} />
          )}
        </div>
      </main>

      {showConfirm ? (
        <div className="modal">
          <div className="modal-card">
            <h3>Run FFmpeg</h3>
            <p>Output: {output}</p>
            {overwrite && resolvedOutputExists ? (
              <div className="warning">
                <p>Overwrite is enabled and the output exists. Type OVERWRITE to confirm.</p>
                <input
                  className="input"
                  value={confirmOverwriteText}
                  onChange={(e) => setConfirmOverwriteText(e.target.value)}
                  placeholder="Type OVERWRITE"
                />
              </div>
            ) : null}
            <div className="button-row">
              <button className="button success" onClick={confirmRun} disabled={!overwriteConfirmed}>Run</button>
              <button className="button ghost" onClick={() => setShowConfirm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}

      {settingsOpen ? (
        <div className="modal settings-modal" onClick={() => setSettingsOpen(false)}>
          <div className="modal-card settings-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <div className="panel-header-title">
                <h2>Settings</h2>
                <div className="panel-subtitle">App-level configuration</div>
              </div>
              <button className="button ghost settings-close" onClick={() => setSettingsOpen(false)} aria-label="Close settings">X</button>
            </div>

            <section className="settings-section">
              <div className="settings-section-head">
                <h3>Appearance</h3>
              </div>
              <div className="settings-theme-selector" role="radiogroup" aria-label="Theme mode">
                <button
                  type="button"
                  role="radio"
                  aria-checked={themeMode === 'light'}
                  className={themeMode === 'light' ? 'button switch-active' : 'button ghost switch-idle'}
                  onClick={() => handleThemeModeChange('light')}
                >
                  Light
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={themeMode === 'dark'}
                  className={themeMode === 'dark' ? 'button switch-active' : 'button ghost switch-idle'}
                  onClick={() => handleThemeModeChange('dark')}
                >
                  Dark
                </button>
              </div>
            </section>

            <section className="settings-section">
              <div className="settings-section-head">
                <h3>OpenRouter API Key</h3>
              </div>
              {configStatus.hasApiKey ? (
                <div className="settings-inline-row">
                  <div className="meta-pill">{configStatus.maskedApiKey || '••••'}</div>
                  <button className="button danger ghost" onClick={handleRemoveApiKey} disabled={configStatus.apiKeySource === 'env'}>
                    {configStatus.apiKeySource === 'env' ? 'Managed by env' : 'Remove'}
                  </button>
                </div>
              ) : (
                <div className="settings-inline-row">
                  <button className="button success" onClick={() => setShowApiKeyEditor(true)}>Add API Key</button>
                </div>
              )}
              {showApiKeyEditor ? (
                <div className="settings-stack">
                  <label className="field">
                    <span>API Key</span>
                    <input
                      className="input"
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="sk-or-v1-..."
                      autoComplete="off"
                    />
                  </label>
                  <div className="button-row">
                    <button className="button success" onClick={handleSaveApiKey} disabled={savingApiKey}>
                      {savingApiKey ? 'Saving...' : 'Save API Key'}
                    </button>
                    <button className="button ghost" onClick={() => setShowApiKeyEditor(false)}>Cancel</button>
                  </div>
                </div>
              ) : null}
            </section>

            <section className="settings-section">
              <div className="settings-section-head">
                <h3>Default Model</h3>
              </div>
              {modelLoadError ? <div className="warning warning-block">Model list failed: {modelLoadError}</div> : null}
              <div className="model-row">
                <label className="field model-field">
                  <span>OpenRouter model</span>
                  <select className="select" value={useCustomModel ? 'custom' : selectedModel} onChange={(e) => {
                    const value = e.target.value;
                    if (value === 'custom') {
                      setUseCustomModel(true);
                    } else {
                      setUseCustomModel(false);
                      setSelectedModel(value);
                    }
                  }}>
                    {models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name ? `${model.name} (${model.id})` : model.id}
                      </option>
                    ))}
                    <option value="custom">Custom</option>
                  </select>
                </label>
                {useCustomModel ? (
                  <label className="field model-field custom-model-field">
                    <span>Custom model ID</span>
                    <input
                      className="input"
                      placeholder="custom/model-id"
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                    />
                  </label>
                ) : null}
              </div>
            </section>

            {apiKeySaveError ? <div className="banner banner-error">{apiKeySaveError}</div> : null}
            {apiKeySaveSuccess ? <div className="banner banner-success">{apiKeySaveSuccess}</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default App;
