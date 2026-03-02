import React from 'react';

const extensions = ['mp4', 'mov', 'mkv', 'webm'];

type Props = {
  output: string;
  outputExists: boolean;
  overwrite: boolean;
  extension: string;
  onPick: () => void;
  onChangeExtension: (ext: string) => void;
  onToggleOverwrite: (value: boolean) => void;
};

const OutputPicker: React.FC<Props> = ({
  output,
  outputExists,
  overwrite,
  extension,
  onPick,
  onChangeExtension,
  onToggleOverwrite
}) => {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Output</h2>
        <button className="button" onClick={onPick}>Choose Output</button>
      </div>
      <div className="output-row">
        <div className="output-status-row">
          <span className={`status-chip ${output ? 'neutral' : 'warn'} compact`}>
            {output ? 'Destination selected' : 'No destination selected'}
          </span>
          {outputExists ? <span className="status-chip warn compact">Existing file detected</span> : null}
        </div>
        <div className={`output-path ${output ? '' : 'is-empty'} ${outputExists ? 'is-warning' : ''}`}>
          {output || 'Select an output file.'}
        </div>
        <div className="output-controls">
          <label className="field">
            <span>Extension</span>
            <select
              className="select"
              value={extension}
              onChange={(e) => onChangeExtension(e.target.value)}
            >
              {extensions.map((ext) => (
                <option key={ext} value={ext}>.{ext}</option>
              ))}
            </select>
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={overwrite}
              onChange={(e) => onToggleOverwrite(e.target.checked)}
            />
            <span>Overwrite</span>
          </label>
        </div>
      </div>
      {outputExists ? (
        <div className="warning warning-block">
          Output file already exists. {overwrite ? 'Overwrite is enabled and will replace it after confirmation.' : 'Enable Overwrite to allow replacing it.'}
        </div>
      ) : null}
    </section>
  );
};

export default OutputPicker;
