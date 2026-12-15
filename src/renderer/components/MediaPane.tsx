import { useRef, useState, type RefObject } from 'react';
import { AudioLines, FileVideo, FolderOpen, GripVertical, Maximize, Minimize, Pause, Play, Plus, Volume2, VolumeX, X } from 'lucide-react';
import mascot from '../assets/koala.png';
import { clock, fileName, metadata, type Media } from '../media';

type Props = {
  files: Media[];
  result: boolean;
  locked: boolean;
  player: RefObject<HTMLVideoElement>;
  choose: () => void;
  change: (files: Media[]) => void;
};

function Player({ file, player }: { file: Media; player: Props['player'] }) {
  const box = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(file.summary.duration || 0);
  const [failed, setFailed] = useState(false);
  const [proxy, setProxy] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [proxyError, setProxyError] = useState(false);
  const build = async () => {
    setPreparing(true);
    try {
      const url = await window.ckoala.buildPreview(file.url);
      setProxy(url);
      setFailed(false);
    } catch { setProxyError(true); }
    finally { setPreparing(false); }
  };
  const audioOnly = !file.summary.video.length;
  const play = () => {
    const el = player.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setFailed(true));
    else el.pause();
  };
  const expand = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen();
  };
  return (
    <div className="player" ref={box}>
      <video src={proxy || file.url} preload="auto" ref={player} playsInline
        aria-label={fileName(file.path)}
        onClick={play} onDoubleClick={expand}
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={e => {
          if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration);
          if (!audioOnly && !e.currentTarget.videoWidth) setFailed(true);
        }}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => setFailed(true)} onVolumeChange={e => setMuted(e.currentTarget.muted)} />
      {failed ? <div className="unavailable">
        <FileVideo /><strong>{preparing ? 'Preparing preview…' : 'Preview unavailable'}</strong>
        {proxy || proxyError ? <span>You can still export with FFmpeg.</span> :
          <><span>FFmpeg can make a temporary copy for playback.</span>
            {!preparing && <button className="outline" onClick={build}>Create preview</button>}
          </>}
      </div> : <>
        {audioOnly && <div className="audio-art"><AudioLines /><strong>{fileName(file.path)}</strong></div>}
        <div className="player-controls">
          <input type="range" aria-label="Seek" min={0} max={length || 1} step="any" value={time}
            style={{ backgroundSize: (length ? 100 * time / length : 0) + '% 100%' }}
            onChange={e => { if (player.current) player.current.currentTime = +e.target.value; setTime(+e.target.value); }} />
          <div className="row">
            <button aria-label={playing ? 'Pause' : 'Play'} onClick={play}>
              {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
            </button>
            <span>{clock(time)} <span className="slash">/</span> {clock(length)}</span>
            <button className="push" aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => {
              if (player.current) player.current.muted = !muted;
            }}>{muted ? <VolumeX /> : <Volume2 />}</button>
            <button aria-label="Toggle fullscreen" onClick={expand}>
              <Maximize className="expand" /><Minimize className="shrink" />
            </button>
          </div>
        </div>
      </>}
    </div>
  );
}

export default function MediaPane({ files, result, locked, player, choose, change }: Props) {
  const [selected, setSelected] = useState('');
  const current = files.find(file => file.url === selected) || files[0];
  const move = (from: number, to: number) => {
    if (locked || from === to || !files[from] || !files[to]) return;
    const next = [...files];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
  };
  return <section className="media-pane" aria-label="Media">
    <div className="row section-title">
      <h2>{result ? (current?.summary.video.length ? 'Exported video' : 'Exported audio') : 'Source media'}</h2>
      {!result && <span className="count">{files.length} / 4</span>}
      {!!files.length && !result && !locked && files.length < 4 &&
        <button className="outline push" onClick={choose}><Plus />Add files</button>}
    </div>
    {!current ? <button aria-label="Choose files" className="dropzone" onClick={choose} disabled={locked}>
      <img src={mascot} alt="" draggable={false} />
      <strong>Drop media files here</strong>
      <span>Up to 4 video or audio files</span>
      <span className="button primary"><FolderOpen />Choose files</span>
    </button> : <>
      <Player key={current.url} file={current} player={player} />
      <div className="file-list">
        {files.map((file, i) => <div key={file.url}
          className={'file-row' + (files.length > 1 && file === current ? ' active' : '')}
          draggable={!locked && files.length > 1}
          onDragStart={e => e.dataTransfer.setData('application/x-koala-index', String(i))}
          onDragOver={e => e.preventDefault()}
          onDrop={e => {
            const n = e.dataTransfer.getData('application/x-koala-index');
            if (!n) return;
            e.stopPropagation();
            e.preventDefault();
            move(Number(n), i);
          }}>
          {!result && <GripVertical className="grip" />}
          <button className="file-info" title={file.path} onClick={() => setSelected(file.url)}
            onKeyDown={e => {
              if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
                e.preventDefault();
                move(i, i + (e.key === 'ArrowUp' ? -1 : 1));
              }
            }}>
            <span className="thumb">{file.summary.video.length ?
              <video muted preload="metadata" src={file.url} /> : <AudioLines />}</span>
            <span className="stack">
              <strong>{fileName(file.path)}</strong>
              <span className="meta">{metadata(file.summary).join('   ·   ')}</span>
            </span>
          </button>
          {!locked && !result && <button className="icon" aria-label={'Remove ' + fileName(file.path)}
            onClick={() => change(files.filter(f => f !== file))}><X /></button>}
        </div>)}
      </div>
    </>}
  </section>;
}
