import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronRight, Copy, Moon, Sun, X } from 'lucide-react';
import type { HistoryEntry } from '../../../electron/history/store';
import type { OpenRouterModel } from '../../../electron/llm/openrouter';
import { fileName, type Review } from '../media';

export type Config = Awaited<ReturnType<typeof window.ckoala.getConfigStatus>>;
export type Theme = 'light' | 'dark';

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === ref.current) close(); }}>
    <div className="dialog-body">
      <div className="row dialog-title">
        <h2 id="modal-title">{title}</h2>
        <button aria-label="Close" className="icon push" onClick={close}><X /></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Settings({ config, models, modelError, model, theme, auto, apply }: {
  config: Config; models: OpenRouterModel[]; modelError: string; model: string; theme: Theme; auto: boolean;
  apply: (theme: Theme, model: string, auto: boolean) => Promise<void>;
}) {
  const [value, setValue] = useState('');
  const [remove, setRemove] = useState(false);
  const [identity, setIdentity] = useState(model);
  const [mode, setMode] = useState(theme);
  const [run, setRun] = useState(auto);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const save = async () => {
    setPending(true);
    try {
      const defaultModel = identity.trim();
      if (value.trim() && !remove) {
        const res = await window.ckoala.saveOpenRouterSettings({ apiKey: value.trim(), defaultModel });
        if (!res.ok) throw new Error(res.error);
      }
      await window.ckoala.setSettings({
        themeMode: mode, openrouterDefaultModel: defaultModel, ...(remove ? { openrouterApiKey: '' } : {})
      });
      await apply(mode, defaultModel, run);
    } catch (err) {
      setError(String(err));
      setPending(false);
    }
  };

  return <form className="settings" onSubmit={e => { e.preventDefault(); void save(); }}>
    <label>OpenRouter API key
      <input type="password" autoComplete="off" value={value} disabled={remove}
        placeholder={config.maskedApiKey || 'Paste your API key'} onChange={e => setValue(e.target.value)} />
    </label>
    {config.apiKeySource === 'settings' &&
      <label className="check"><input type="checkbox" checked={remove} onChange={e => setRemove(e.target.checked)} />
        Remove saved key
      </label>}
    {config.apiKeySource === 'env' && <p className="muted">A key is available from your environment.</p>}
    <label>Default model
      <input list="models" placeholder="Select or enter a model ID" value={identity} onChange={e => setIdentity(e.target.value)} />
      <datalist id="models">{models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</datalist>
    </label>
    {modelError && <p className="warning">{modelError} You can enter a model ID above.</p>}
    <p className="muted">OpenRouter receives your request, file paths and media details. Media stays on this computer.</p>
    <div className="row appearance">Appearance
      <button type="button" className="outline push" aria-pressed={mode === 'dark'} onClick={() => setMode('dark')}><Moon />Dark</button>
      <button type="button" className="outline" aria-pressed={mode === 'light'} onClick={() => setMode('light')}><Sun />Light</button>
    </div>
    <label className="check"><input type="checkbox" checked={run} onChange={e => setRun(e.target.checked)} />
      Auto-export after validation for this session
    </label>
    {error && <p role="alert">{error}</p>}
    <button className="primary push" disabled={pending}><Check />Save settings</button>
  </form>;
}

export function History() {
  const [entries, setEntries] = useState<HistoryEntry[]>();
  const [error, setError] = useState('');
  useEffect(() => { window.ckoala.getHistory().then(setEntries).catch(e => setError(String(e))); }, []);
  if (!entries) return <p>{error || 'Loading history…'}</p>;
  if (!entries.length) return <p className="muted">Your exports and failed attempts will appear here.</p>;
  const generated = entries.filter(e => e.generationAttempts);
  const firstPass = generated.filter(e => e.firstAttemptSuccess).length;
  return <div className="history">
    {!!generated.length && <p className="muted">{firstPass} of {generated.length} commands passed on the first attempt.</p>}
    {entries.map(e => <details key={e.id}>
      <summary><ChevronRight />
        <span className="stack"><strong>{fileName(e.output) || e.instruction}</strong>
          <span>{new Date(e.createdAt).toLocaleString()}</span></span>
        <span className={'push ' + e.status}>{e.status}</span>
      </summary>
      <p>{e.instruction}</p>
      <p className="muted">{e.model} · {e.generationAttempts || 1} attempt(s)</p>
      <p>{e.inputs.join(', ')} → {e.output}</p>
      {e.command && <pre>{e.command}</pre>}
      {e.explanation && <p>{e.explanation}</p>}
      {e.firstFailureReason && <p className="muted">{e.firstFailureReason}</p>}
      {e.error && <p className="warning">{e.error}</p>}
      {e.rawLlmOutput && <details><summary>Model response</summary><pre>{e.rawLlmOutput}</pre></details>}
    </details>)}
  </div>;
}

export function CommandEditor({ review, inputs, output, overwrite, save }: {
  review: Review; inputs: string[]; output: string; overwrite: boolean; save: (review: Review) => void;
}) {
  const [draft, setDraft] = useState(review.parsed.command);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const validate = async () => {
    setPending(true);
    try {
      const res = await window.ckoala.validateCommand({ inputs, output, overwrite, command: draft });
      if (!res.validation?.allowed) {
        setError(res.error || res.validation?.reasons.join(' ') || 'Command blocked.');
        return;
      }
      save({ ...review, edited: true, parsed: { command: draft, explanation: '', warnings: [], assumptions: [] },
        validation: res.validation });
    } catch (err) { setError(String(err)); }
    finally { setPending(false); }
  };
  return <div className="command">
    <textarea value={draft} disabled={pending} aria-label="FFmpeg command" spellCheck={false}
      onChange={e => { setDraft(e.target.value); setError(''); setCopied(false); }} />
    {error && <p role="alert">{error}</p>}
    <div className="row">
      <button className="outline" onClick={() =>
        navigator.clipboard.writeText(draft).then(() => setCopied(true)).catch(() => setError('Could not copy to the clipboard.'))}>
        <Copy />{copied ? 'Copied' : 'Copy'}
      </button>
      <button className="primary push" disabled={pending || !draft.trim() || draft === review.parsed.command}
        onClick={validate}>Validate &amp; save</button>
    </div>
    {review.parsed.explanation && <p>{review.parsed.explanation}</p>}
    {review.parsed.assumptions.map((a, i) => <p className="muted" key={i}>{a}</p>)}
    <details><summary>Generation details · {review.attempts} of 3 attempts</summary>
      {review.attemptTrace.map(t => <p key={t.attempt}>{t.attempt}. {t.reason || t.phase}</p>)}
      {review.rawOutput && <pre>{review.rawOutput}</pre>}
    </details>
  </div>;
}

export function Logs({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLPreElement>(null);
  const [follow, setFollow] = useState(true);
  useEffect(() => {
    if (ref.current && follow) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines, follow]);
  return <>
    <pre ref={ref}>{lines.join('\n') || 'Waiting for FFmpeg…'}</pre>
    <label className="check"><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)} />Follow log</label>
  </>;
}

export function Confirm({ output, run }: { output: string; run: (value: string) => void }) {
  const [value, setValue] = useState('');
  return <form className="settings" onSubmit={e => { e.preventDefault(); if (value === 'OVERWRITE') run(value); }}>
    <p>{output}</p>
    <label>Type OVERWRITE to replace this file permanently.
      <input value={value} onChange={e => setValue(e.target.value)} />
    </label>
    <button className="danger push" disabled={value !== 'OVERWRITE'}>Replace and export</button>
  </form>;
}
