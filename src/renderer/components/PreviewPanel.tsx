import React from 'react';

type Props = {
  attempts: number;
  attemptTrace?: Array<{
    attempt: number;
    phase: 'request' | 'parse' | 'schema' | 'command' | 'validation' | 'success';
    ok: boolean;
    reason?: string;
    rawOutput?: string;
  }>;
  command: string;
  explanation?: string;
  assumptions?: string[];
  warnings?: string[];
  validation?: { allowed: boolean; reasons: string[]; warnings: string[]; outputExists?: boolean };
  blockedReasons?: string[];
  rawOutput?: string;
  editMode: boolean;
  onToggleEdit: (value: boolean) => void;
  onEdit: (value: string) => void;
};

const PreviewPanel: React.FC<Props> = ({
  attempts,
  attemptTrace,
  command,
  explanation,
  assumptions,
  warnings,
  validation,
  blockedReasons,
  rawOutput,
  editMode,
  onToggleEdit,
  onEdit
}) => {
  const hasValidation = typeof validation?.allowed === 'boolean';
  const isAllowed = !!validation?.allowed;
  const getTraceBadgeClass = (item: NonNullable<Props['attemptTrace']>[number]) => {
    if (item.ok) return 'is-ok';
    if (item.phase === 'validation') return 'is-validation';
    if ((item.reason || '').toLowerCase().includes('timed out')) return 'is-timeout';
    return 'is-failed';
  };

  return (
    <section className="panel panel-tight">
      <div className="panel-header">
        <div className="panel-header-title">
          <h2>Review</h2>
          <div className="panel-subtitle">Review and validate before running</div>
        </div>
        <div className="attempt-badge">Attempt {attempts}/3</div>
      </div>

      <div className={`validation-card ${hasValidation ? (isAllowed ? 'is-allowed' : 'is-blocked') : ''}`}>
        <div className="validation-header">
          <div className={hasValidation ? (isAllowed ? 'status-chip ok' : 'status-chip danger') : 'status-chip neutral'}>
            {hasValidation ? (isAllowed ? 'Allowed' : 'Blocked') : 'Awaiting validation'}
          </div>
          <div className="validation-caption">
            {!hasValidation
              ? 'Generate or validate a command to see safety status.'
              : validation?.allowed
              ? 'Command passed safety validation and can run.'
              : 'Command is blocked until validation issues are resolved.'}
          </div>
        </div>
        {validation?.warnings?.length ? (
          <div className="validation-group warnings">
            <div className="validation-group-title">Warnings</div>
            <ul>
              {validation.warnings.map((reason, idx) => (
                <li key={`${reason}-${idx}`}>{reason}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {validation?.reasons?.length ? (
          <div className="validation-group blocked">
            <div className="validation-group-title">Validation reasons</div>
            <ul>
              {validation.reasons.map((reason, idx) => (
                <li key={`${reason}-${idx}`}>{reason}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {blockedReasons?.length ? (
          <div className="validation-group blocked">
            <div className="validation-group-title">Blocked reasons</div>
            <ul>
              {blockedReasons.map((reason, idx) => (
                <li key={`${reason}-${idx}`}>{reason}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <label className={`toggle advanced-toggle ${editMode ? 'is-active' : ''}`}>
        <input type="checkbox" checked={editMode} onChange={(e) => onToggleEdit(e.target.checked)} />
        <span>Edit command (advanced)</span>
      </label>

      {editMode ? (
        <div className="advanced-warning">
          Advanced edit mode is enabled. Manual command edits may change validation results or be blocked.
        </div>
      ) : null}

      <div className="command-card">
        {editMode ? (
          <textarea className="textarea monospace command-editor" value={command} onChange={(e) => onEdit(e.target.value)} />
        ) : (
          <pre className={`command-preview ${command ? '' : 'is-empty'}`}>{command || 'No command yet.'}</pre>
        )}
      </div>

      {explanation ? (
        <div className="explanation">
          <div className="content-block">
            <h3>LLM Explanation</h3>
            <p>{explanation}</p>
          </div>
          {assumptions?.length ? (
            <div className="content-block">
              <h4>Assumptions</h4>
              <ul>
                {assumptions.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {warnings?.length ? (
            <div className="content-block warnings-block">
              <h4>LLM Warnings</h4>
              <ul>
                {warnings.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {rawOutput ? (
        <details className="raw-output">
          <summary>Raw LLM output (diagnostic)</summary>
          <pre>{rawOutput}</pre>
        </details>
      ) : null}

      {attemptTrace?.length ? (
        <details className="attempt-trace" open>
          <summary>Repair attempt diagnostics</summary>
          <div className="attempt-trace-list">
            {attemptTrace.map((item, idx) => (
              <div key={`${item.attempt}-${item.phase}-${idx}`} className={`attempt-trace-item ${item.ok ? 'ok' : 'fail'}`}>
                <div className="attempt-trace-head">
                  <span className="attempt-trace-pill">Attempt {item.attempt}</span>
                  <span className="attempt-trace-pill">{item.phase}</span>
                  <span className={`attempt-trace-pill ${getTraceBadgeClass(item)}`}>{item.ok ? 'ok' : 'failed'}</span>
                </div>
                {item.reason ? <div className="attempt-trace-reason">{item.reason}</div> : null}
                {item.rawOutput ? (
                  <details className="attempt-trace-raw">
                    <summary>Raw output</summary>
                    <pre>{item.rawOutput}</pre>
                  </details>
                ) : null}
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
};

export default PreviewPanel;
