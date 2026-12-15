import { ArrowRight, ChevronDown, CircleCheck, Clock, File, FileText, Folder, FolderOpen, Maximize2, Monitor, Pencil, Sparkles, Timer, Video, Volume2, VolumeX, type LucideIcon } from 'lucide-react';
import { comparison, duration, fileName, fileSize, folder, formats, type Media, type Review } from '../media';

export function Destination({ output, directory, choose }: {
  output: string; directory: string; choose: () => void;
}) {
  return <div className="destination">
    <h2>Save as</h2>
    <button className="path" onClick={choose} title={output || directory}>
      <Folder />
      <span className="stack">
        <strong>{output ? fileName(output) : directory || 'Same folder as source'}</strong>
        {output && <span>{folder(output)}</span>}
      </span>
      <span>Change</span>
    </button>
  </div>;
}

type FormProps = {
  instruction: string;
  setInstruction: (text: string) => void;
  format: string;
  setFormat: (format: string) => void;
};

export function Request({ instruction, setInstruction, setFormat }: Omit<FormProps, 'format'>) {
  return <>
    <label className="section-title row" htmlFor="instruction"><Sparkles />Your request</label>
    <textarea id="instruction" placeholder="Try ‘Convert to a 1080p MP4 and keep the original audio.’"
      value={instruction} onChange={e => setInstruction(e.target.value)} />
    <h2 className="quick-title">Quick starts</h2>
    <div className="quick">
      <button onClick={() => { setFormat('mp4'); setInstruction('Convert to MP4 using H.264 and AAC audio.'); }}>
        <File />Convert to MP4
      </button>
      <button onClick={() => setInstruction('Resize to 1080p and keep the original audio.')}>
        <Maximize2 />Resize to 1080p
      </button>
      <button onClick={() => setInstruction('Remove the audio and keep the video unchanged.')}>
        <VolumeX />Mute video
      </button>
    </div>
  </>;
}

export function Format({ format, setFormat }: Pick<FormProps, 'format' | 'setFormat'>) {
  return <label className="format row">Format
    <span className="select push">
      <select value={format} onChange={e => setFormat(e.target.value)}>
        {formats.map(f => <option key={f} value={f}>{f.toUpperCase()}</option>)}
      </select><ChevronDown />
    </span>
  </label>;
}

const labels: Record<string, LucideIcon> = { Format: File, Resolution: Monitor, Video, Audio: Volume2 };

export function Details({ review, files, instruction, output, edit }: {
  review: Review; files: Media[]; instruction: string; output: string; edit: () => void;
}) {
  const changes = comparison(files, output, review.validation.sanitizedArgs);
  return <>
    <div className="row section-title">
      <h2><Sparkles />Your request</h2>
      <button className="quiet push" onClick={edit}><Pencil />Edit</button>
    </div>
    <p className="request">{instruction}</p>
    <h2 className="details-title">Export details</h2>
    {files.length > 1 && <p className="muted">Compared with {fileName(files[0].path)}</p>}
    <div className="comparison">
      {changes.map(([label, before, after]) => {
        const Icon = labels[label];
        return <div className="detail" key={label}>
          <span><Icon />{label}</span><span>{before || '—'}</span><ArrowRight /><strong>{after}</strong>
        </div>;
      })}
    </div>
    {review.edited && <p className="muted">Command edited manually.</p>}
    {[...review.validation.warnings, ...review.parsed.warnings].map((text, i) =>
      <p className="warning" key={i}>{text}</p>)}
  </>;
}

export function Receipt({ result, elapsed, running, output, show, progress }: {
  result?: Media; elapsed: number; running: boolean; output: string; show: () => void; progress: string;
}) {
  return <section className="receipt">
    <h2>{running ? <Timer /> : <CircleCheck />}{running ? 'Exporting…' : 'Export complete'}</h2>
    <progress max={1} value={running ? undefined : 1} aria-label="Export progress" />
    {running ? <div className="detail"><Clock />Processed<strong>{progress || 'Starting…'}</strong></div> : <>
      <div className="detail"><Clock />Duration<strong>{duration(result?.summary.duration)}</strong></div>
      <div className="detail"><FileText />File size<strong>{result ? fileSize(result.summary.size) : 'Unknown'}</strong></div>
    </>}
    <div className="detail"><Timer />{running ? 'Elapsed time' : 'Export time'}<strong>{duration(elapsed)}</strong></div>
    <h2>{running ? 'Saving to' : 'Saved to'}</h2>
    <div className="saved path" title={output}>
      <Folder /><span className="stack"><strong>{fileName(output)}</strong><span>{folder(output)}</span></span>
    </div>
    {!running && <button className="outline" onClick={show}><FolderOpen />Open folder</button>}
  </section>;
}
