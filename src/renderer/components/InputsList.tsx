import React from 'react';

export type InputItem = {
  id: string;
  path: string;
  summary?: {
    duration?: number;
    video: { codec: string; width?: number; height?: number; fps?: string }[];
    audio: { codec: string; sampleRate?: number; channels?: number }[];
  };
  error?: string;
};

type Props = {
  inputs: InputItem[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  onReorder: (from: number, to: number) => void;
};

const formatDuration = (value?: number) => {
  if (!value && value !== 0) return 'unknown';
  const total = Math.round(value);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const InputsList: React.FC<Props> = ({ inputs, onAdd, onRemove, onReorder }) => {
  const handleDragStart = (event: React.DragEvent<HTMLDivElement>, index: number) => {
    event.dataTransfer.setData('text/plain', String(index));
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>, index: number) => {
    event.preventDefault();
    const from = Number(event.dataTransfer.getData('text/plain'));
    if (Number.isNaN(from) || from === index) return;
    onReorder(from, index);
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Inputs</h2>
        <button className="button" onClick={onAdd}>Add Input</button>
      </div>
      {inputs.length === 0 ? (
        <div className="dropzone-empty">
          <div className="dropzone-glyph" aria-hidden="true">+</div>
          <div>
            <div className="dropzone-title">Drop files here</div>
            <div className="empty">or click Add Input to choose up to 4 media files.</div>
          </div>
        </div>
      ) : (
        <div className="inputs-list">
          {inputs.map((input, index) => (
            <div
              key={input.id}
              className="input-row"
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, index)}
            >
              <div className="drag-handle">::</div>
              <div className="input-details">
                <div className="input-title">{input.path.split(/[\\/]/).pop()}</div>
                <div className="input-path">{input.path}</div>
                {input.error ? (
                  <div className="input-error">
                    <span className="status-chip danger compact">ffprobe error</span>
                    <span>{input.error}</span>
                  </div>
                ) : (
                  <div className="input-meta">
                    <span className="meta-pill">Duration: {formatDuration(input.summary?.duration)}</span>
                    {input.summary?.video?.length ? (
                      <span className="meta-pill">
                        Video: {input.summary.video.map((v) => `${v.codec} ${v.width || '?'}x${v.height || '?'} ${v.fps || ''}`).join(', ')}
                      </span>
                    ) : null}
                    {input.summary?.audio?.length ? (
                      <span className="meta-pill">
                        Audio: {input.summary.audio.map((a) => `${a.codec} ${a.sampleRate || '?'}Hz ${a.channels || '?'}ch`).join(', ')}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
              <button className="button ghost" onClick={() => onRemove(input.id)}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default InputsList;
