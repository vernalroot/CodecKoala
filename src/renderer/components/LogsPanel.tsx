import React, { useEffect, useRef } from 'react';

type Props = {
  logs: string[];
  autoScroll: boolean;
  onToggleAutoScroll: (value: boolean) => void;
  onCopy: () => void;
  running?: boolean;
};

const LogsPanel: React.FC<Props> = ({ logs, autoScroll, onToggleAutoScroll, onCopy, running }) => {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (autoScroll) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  return (
    <section className="panel panel-tight">
      <div className="panel-header">
        <div className="panel-header-title">
          <h2>Output</h2>
          <span className={`status-chip ${running ? 'info pulse' : 'neutral'} compact`}>
            {running ? 'Streaming' : 'Idle'}
          </span>
        </div>
        <div className="log-actions">
          <label className="toggle">
            <input type="checkbox" checked={autoScroll} onChange={(e) => onToggleAutoScroll(e.target.checked)} />
            <span>Auto-scroll</span>
          </label>
          <button className="button ghost" onClick={onCopy}>Copy logs</button>
        </div>
      </div>
      <div className={`logs-view monospace ${running ? 'is-running' : ''}`}>
        {logs.length === 0 ? <div className="empty">Logs will appear here when FFmpeg starts running.</div> : logs.map((line, idx) => (
          <div key={`${idx}-${line}`} className="log-line">{line}</div>
        ))}
        <div ref={endRef} />
      </div>
    </section>
  );
};

export default LogsPanel;
