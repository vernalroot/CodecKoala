import React from 'react';

export type HistoryEntry = {
  id: string;
  createdAt: string;
  status: string;
  instruction: string;
  model: string;
  inputs: string[];
  output: string;
  command?: string;
  explanation?: string;
  assumptions?: string[];
  warnings?: string[];
  error?: string;
  rawLlmOutput?: string;
  generationAttempts?: number;
  firstAttemptSuccess?: boolean;
  firstFailureReason?: string;
  attemptTrace?: Array<{
    attempt: number;
    phase: 'request' | 'parse' | 'schema' | 'command' | 'validation' | 'success';
    ok: boolean;
    reason?: string;
  }>;
};

type Props = {
  open: boolean;
  entries: HistoryEntry[];
  onClose: () => void;
};

const HistoryDrawer: React.FC<Props> = ({ open, entries, onClose }) => {
  if (!open) return null;
  const generated = entries.filter((entry) => typeof entry.generationAttempts === 'number' && (entry.generationAttempts || 0) > 0);
  const firstPassWins = generated.filter((entry) => entry.firstAttemptSuccess).length;
  const firstPassRate = generated.length ? Math.round((firstPassWins / generated.length) * 100) : 0;

  return (
    <div className="drawer">
      <div className="drawer-header">
        <div className="panel-header-title">
          <h2>History</h2>
          <div className="panel-subtitle">Recent generate/run attempts</div>
        </div>
        <button className="button ghost" onClick={onClose}>Close</button>
      </div>
      <div className="history-summary">
        <div className="history-summary-item">
          <span>Generated entries</span>
          <strong>{generated.length}</strong>
        </div>
        <div className="history-summary-item">
          <span>First-attempt success</span>
          <strong>{firstPassWins}/{generated.length} ({firstPassRate}%)</strong>
        </div>
      </div>
      <div className="drawer-body">
        {entries.length === 0 ? (
          <div className="empty">No history yet.</div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className={`history-card ${entry.status === 'failed' ? 'is-failed' : ''}`}>
              <div className="history-card-head">
                <div className={`status-chip compact ${entry.status}`}>
                  {entry.status}
                </div>
                <div className="history-meta">{new Date(entry.createdAt).toLocaleString()}</div>
              </div>
              <div className="history-title">{entry.instruction}</div>
              <div className="history-meta">Model: {entry.model}</div>
              {typeof entry.generationAttempts === 'number' ? (
                <div className="history-meta">
                  Generation: {entry.generationAttempts}/3 attempts
                  {typeof entry.firstAttemptSuccess === 'boolean' ? ` | First attempt: ${entry.firstAttemptSuccess ? 'yes' : 'no'}` : ''}
                </div>
              ) : null}
              {entry.firstFailureReason ? <div className="history-meta">First failure: {entry.firstFailureReason}</div> : null}
              <div className="history-path"><strong>Output:</strong> {entry.output}</div>
              <div className="history-path"><strong>Inputs:</strong> {entry.inputs.join(', ')}</div>
              {entry.command ? <pre className="command-preview history-command">{entry.command}</pre> : null}
              {entry.explanation ? <p className="history-explanation">{entry.explanation}</p> : null}
              {entry.error ? <div className="error history-error">{entry.error}</div> : null}
              {entry.rawLlmOutput ? (
                <details className="raw-output">
                  <summary>Raw LLM output (diagnostic)</summary>
                  <pre>{entry.rawLlmOutput}</pre>
                </details>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default HistoryDrawer;
