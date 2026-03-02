import React from 'react';

const examples = [
  'Convert to 1080p H.264 with AAC audio.',
  'Extract audio only as AAC.',
  'Convert to 480p with 24fps at high quality.'
];

type Props = {
  value: string;
  onChange: (value: string) => void;
};

const PromptBox: React.FC<Props> = ({ value, onChange }) => {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Instruction</h2>
      </div>
      <p className="field-help">Describe the desired transform in plain language. The command will be validated before it can run.</p>
      <textarea
        className="textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Describe what you want FFmpeg to do."
      />
      <div className="chips-label">Quick intents</div>
      <div className="chips">
        {examples.map((example) => (
          <button key={example} className="chip" onClick={() => onChange(example)}>
            {example}
          </button>
        ))}
      </div>
    </section>
  );
};

export default PromptBox;
