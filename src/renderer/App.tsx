import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, ChevronDown, CircleAlert, History as HistoryIcon,
  KeyRound, LoaderCircle, Pause, Play, Plus, Settings as Gear, ShieldCheck, Terminal, Upload, X
} from 'lucide-react';
import type { HistoryEntry } from '../../electron/history/store';
import type { GenerateResult } from '../../electron/llm/generateWithRepair';
import mark from './assets/mark.svg';
import { CommandEditor, Confirm, History, Logs, Modal, Settings } from './components/Dialogs';
import { Destination, Details, Format, Receipt, Request } from './components/Inspector';
import MediaPane from './components/MediaPane';
import { audioOutput, extension, fileName, folder, formats, suggestOutput, withFormat, type Media, type Review } from './media';
import { usePreferences } from './usePreferences';

const api = window.ckoala;
const dialogs = { settings: 'Settings', command: 'FFmpeg command', history: 'History', logs: 'Export log', overwrite: 'Replace existing file?' };
type Stage = 'setup' | 'generating' | 'review' | 'running' | 'done';

function App() {
  const prefs = usePreferences();
  const [stage, setStage] = useState<Stage>('setup');
  const [dialog, setDialog] = useState<keyof typeof dialogs>();
  const [error, setError] = useState('');
  const [files, setFiles] = useState<Media[]>([]);
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [picked, setPicked] = useState('');
  const [format, setFormat] = useState('mp4');
  const [existing, setExisting] = useState('');
  const [replacement, setReplacement] = useState('');
  const [review, setReview] = useState<Review>();
  const [attempt, setAttempt] = useState(1);
  const [lines, setLines] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<Media>();
  const [playing, setPlaying] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const request = useRef('');
  const output = picked || suggestOutput(files[0]?.path, prefs.directory, format);
  const inputs = files.map(f => f.path);
  const overwrite = !!output && replacement === output;
  const exists = !!output && existing === output;
  const conflict = inputs.includes(output);
  const configuring = stage === 'setup';
  const generating = stage === 'generating';
  const running = stage === 'running';
  const done = stage === 'done';
  const busy = importing || generating || running;
  const step = running || done ? 2 : stage === 'review' ? 1 : 0;
  const canReview = !busy && prefs.config.hasApiKey && prefs.model && !prefs.warning && files.length &&
    instruction.trim() && output && !conflict && (!exists || overwrite);
  const job = { inputs, output, overwrite };
  const close = () => setDialog(undefined);
  const report = (err: unknown) => setError(String(err));

  useEffect(() => {
    let current = true;
    if (!configuring) return;
    setExisting('');
    setReplacement('');
    if (output) {
      api.checkPath(output).then(r => { if (current && r.exists) setExisting(output); }).catch(report);
    }
    return () => { current = false; };
  }, [output, configuring]);

  useEffect(() => {
    const offLog = api.onFfmpegLog(line => setLines(prev => [...prev.slice(-999), line]));
    const offGeneration = api.onGenerationProgress(event => {
      if (request.current === event.requestId) setAttempt(event.attempt);
    });
    return () => { offLog(); offGeneration(); };
  }, []);

  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const timer = setInterval(() => setElapsed((Date.now() - start) / 1000), 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    const el = player.current;
    if (!done || !el) return;
    const update = () => setPlaying(!el.paused);
    el.addEventListener('play', update);
    el.addEventListener('pause', update);
    return () => {
      el.removeEventListener('play', update);
      el.removeEventListener('pause', update);
    };
  }, [done, result]);

  const setup = () => {
    setStage('setup');
    setReview(undefined);
    setError('');
  };

  const changeFiles = (next: Media[]) => {
    setup();
    for (const file of files) {
      if (!next.includes(file)) void api.releasePreview(file.url);
    }
    setFiles(next);
    if (!next.length) setPicked('');
  };

  const add = async (paths?: string[]) => {
    if (busy || done) return;
    setImporting(true);
    try {
      const chosen = [...new Set(paths ?? await api.selectInputs())].filter(p => p && !inputs.includes(p));
      if (!chosen.length) {
        if (paths?.length) setError('Choose a different local file. Duplicate inputs are skipped.');
        return;
      }
      const errors: string[] = [];
      const next = [...files];
      for (const path of chosen) {
        if (next.length === 4) {
          errors.push('You can use up to four files at once.');
          break;
        }
        const probe = await api.ffprobe(path);
        if (probe.ok) next.push({ path, url: probe.url, summary: probe.summary });
        else errors.push('Could not read ' + fileName(path) + '. ' + probe.error);
      }
      if (next.length > files.length) changeFiles(next);
      setError(errors.join(' '));
    } catch (err) { report(err); }
    finally { setImporting(false); }
  };

  const chooseOutput = async () => {
    try {
      const path = await api.selectOutput(output || 'Export.' + format);
      if (!path || path === output) return;
      const ext = extension(path);
      if (ext && !formats.includes(ext)) {
        setError('Choose a supported format (' + formats.join(', ') + ').');
        return;
      }
      setup();
      setPicked(ext ? path : withFormat(path, format));
      if (ext) setFormat(ext);
      prefs.remember(folder(path));
    } catch (err) { report(err); }
  };

  const changeFormat = (ext: string) => {
    setFormat(ext);
    setPicked(withFormat(picked, ext));
    setError('');
  };

  const record = (status: HistoryEntry['status'], data: GenerateResult, model: string, error?: string) => {
    api.addHistory({
      id: crypto.randomUUID(), createdAt: new Date().toISOString(), status, inputs, output, instruction, model, error,
      ...data.parsed, generationAttempts: data.attempts, firstAttemptSuccess: data.attemptTrace[0]?.ok,
      firstFailureReason: data.attemptTrace.find(t => !t.ok)?.reason,
      attemptTrace: data.attemptTrace.map(({ rawOutput: _raw, ...trace }) => trace),
      rawLlmOutput: status === 'failed' ? data.rawOutput : undefined
    }).catch(() => setError('Could not save this export to history.'));
  };

  const run = async (plan: Review, confirmation?: string) => {
    if (!plan.validation.allowed || running) return;
    if (plan.validation.outputExists && confirmation !== 'OVERWRITE') {
      setDialog('overwrite');
      return;
    }
    close();
    player.current?.pause();
    setLines([]);
    setError('');
    setElapsed(0);
    setCanceling(false);
    setStage('running');
    try {
      const response = await api.runFfmpeg({ ...job, command: plan.parsed.command, confirmOverwrite: confirmation });
      if (!response.ok) {
        record(response.canceled ? 'canceled' : 'failed', plan, plan.model, response.error);
        setup();
        setError(response.error || 'Export failed.');
        return;
      }
      record('success', plan, plan.model);
      const probe = await api.ffprobe(output);
      if (probe.ok) setResult({ path: output, summary: probe.summary, url: probe.url });
      else setError('File saved, but its media details could not be read.');
      setElapsed(response.elapsed ?? 0);
      setStage('done');
    } catch (err) { setup(); report(err); }
  };

  const generate = async () => {
    if (!canReview) return;
    setStage('generating');
    setError('');
    setAttempt(1);
    const requestId = crypto.randomUUID();
    request.current = requestId;
    try {
      const data = await api.generateCommand({
        ...job, requestId, model: prefs.model, instruction,
        summaries: Object.fromEntries(files.map(file => [file.path, file.summary]))
      });
      if (!data.success || !data.parsed || !data.validation?.allowed) {
        const message = data.validation?.reasons.join(' ') || data.error || data.parseError || 'Could not generate a valid command.';
        record('failed', data, prefs.model, message);
        setup();
        setError(message);
        return;
      }
      const plan = { ...data, parsed: data.parsed, validation: data.validation, model: prefs.model };
      setReview(plan);
      setStage('review');
      if (prefs.auto && !data.validation.outputExists && !data.validation.warnings.length && !data.parsed.warnings.length) {
        await run(plan);
      }
    } catch (err) { setup(); report(err); }
  };

  const reset = () => {
    changeFiles([]);
    if (result) void api.releasePreview(result.url);
    setResult(undefined);
    setPlaying(false);
    setLines([]);
    setInstruction('');
    setFormat('mp4');
  };

  const progress = lines.findLast(l => /time=\d+:/.test(l))?.match(/time=([\d:]+)/)?.[1] || '';
  const logButton = <button className="quiet" onClick={() => setDialog('logs')}><Terminal />View log<ChevronDown /></button>;
  const showExport = () => api.showExport(output).then(ok => { if (!ok) setError('The exported file has moved or been deleted.'); }).catch(report);
  const stop = async () => {
    setCanceling(true);
    try { await api.cancelRun(); } catch (err) { report(err); setCanceling(false); }
  };
  const playResult = () => {
    const video = player.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => setError('This format cannot play here. Open the folder to use another player.'));
    else video.pause();
  };

  return <main className="app" data-theme={prefs.theme}
    onDragOver={e => {
      e.preventDefault();
      if (e.dataTransfer.types.includes('Files') && !done && !busy && !dialog) setDragging(true);
    }}
    onDragLeave={e => { if (!e.relatedTarget) setDragging(false); }}
    onDrop={e => {
      e.preventDefault();
      setDragging(false);
      if (!dialog && e.dataTransfer.files.length) void add(Array.from(e.dataTransfer.files, f => api.pathForFile(f)));
    }}>
    <header>
      <h1><img src={mark} alt="" draggable={false} />CodecKoala</h1>
      <ol aria-label="Export steps">
        {['Setup', 'Review', 'Export'].map((label, i) => <li key={label}
          aria-current={i === step ? 'step' : undefined} className={i <= step ? 'reached' : ''}>
          <span>{i < step || done ? <Check /> : i + 1}</span>{label}
        </li>)}
      </ol>
      <nav className="row">
        <button className="quiet" onClick={() => setDialog('history')}><HistoryIcon />History</button>
        <span className="separator" />
        <button className="icon" aria-label="Settings" onClick={() => setDialog('settings')}><Gear /></button>
      </nav>
    </header>
    <div className={'workspace' + (dragging ? ' dragging' : '')}>
      <MediaPane files={done && result ? [result] : files} result={done && !!result}
        locked={busy || done} player={player} change={changeFiles} choose={() => add()} />
      <aside key={step} aria-label="Export settings">
        {step === 2 ? <Receipt running={running} elapsed={elapsed} progress={progress}
          output={output} result={result} show={showExport} /> :
          <fieldset disabled={busy}>
            {stage === 'review' && review ?
              <Details instruction={instruction} files={files} review={review} output={output} edit={setup} /> :
              <Request instruction={instruction} setInstruction={setInstruction} setFormat={changeFormat} />}
            <Destination output={output} directory={prefs.directory} choose={chooseOutput} />
            {step === 0 && <Format format={format} setFormat={changeFormat} />}
            {conflict ? <p className="warning">Choose a different name to keep the source file safe.</p> :
              exists && step === 0 && <label className="check warning">
                <input type="checkbox" checked={overwrite} onChange={e => setReplacement(e.target.checked ? output : '')} />
                Replace existing file after confirmation
              </label>}
            {review?.validation.outputExists && <p className="warning">You’ll be asked to confirm replacement of this file.</p>}
          </fieldset>}
      </aside>
    </div>
    {(error || prefs.warning) && <div className="notice row" role="alert"><CircleAlert />
      <span>{error || prefs.warning}</span>
      {!!lines.length && step === 0 && logButton}
      {error && <button className="icon" aria-label="Dismiss" onClick={() => setError('')}><X /></button>}
    </div>}
    <footer className="row">
      {step === 0 ? <>
        {busy ? <span className="row status" role="status"><LoaderCircle className="spinner" />
          {importing ? 'Reading media…' : attempt === 1 ? 'Generating and validating command…' : 'Repairing command · Attempt ' + attempt + ' of 3'}
        </span> : !prefs.config.hasApiKey ? <div className="row status">
          <KeyRound />Connect OpenRouter to generate commands.
          <button className="outline" onClick={() => setDialog('settings')}>Add API key</button>
        </div> : <button className="quiet model" onClick={() => setDialog('settings')}>
          <Gear /><span>{prefs.model || (prefs.modelError ? 'Choose a model' : 'Loading models…')}</span><ChevronDown />
        </button>}
        <button className="primary push" disabled={!canReview} onClick={generate}>
          {generating ? 'Preparing…' : prefs.auto && !exists ? 'Generate & export' : 'Review export'}<ArrowRight />
        </button>
      </> : step === 1 && review ? <>
        <span className="row status"><ShieldCheck />Command validated</span><span className="separator" />
        <button className="quiet" onClick={() => setDialog('command')}><Terminal />View command<ChevronDown /></button>
        <button className="quiet push" onClick={setup} disabled={importing}><ArrowLeft />Back</button>
        <button className="primary" disabled={importing} onClick={() => run(review)}>
          <Upload />{audioOutput(files, output, review.validation.sanitizedArgs) ? 'Export audio' : 'Export video'}
        </button>
      </> : <>
        {logButton}
        {running ? <button className="danger push" disabled={canceling} onClick={stop}>
          <X />{canceling ? 'Canceling…' : 'Cancel export'}
        </button> : <>
          <button className="quiet push" onClick={reset}><Plus />New export</button>
          {result && <button className="primary" onClick={playResult}>
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
            {(playing ? 'Pause ' : 'Play ') + (result.summary.video.length ? 'video' : 'audio')}
          </button>}
        </>}
      </>}
    </footer>
    {dialog && <Modal title={dialogs[dialog]} close={close}>
      {dialog === 'settings' && <Settings {...prefs} apply={async (...args) => { await prefs.apply(...args); close(); }} />}
      {dialog === 'history' && <History />}
      {dialog === 'command' && review && <CommandEditor review={review} {...job} save={plan => { setReview(plan); close(); }} />}
      {dialog === 'logs' && <Logs lines={lines} />}
      {dialog === 'overwrite' && review && <Confirm output={output} run={value => run(review, value)} />}
    </Modal>}
  </main>;
}
export default App;
