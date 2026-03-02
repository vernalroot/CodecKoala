import React from 'react';

export type ModelOption = { id: string; name?: string };

type Props = {
  models: ModelOption[];
  selected: string;
  custom: string;
  useCustom: boolean;
  loadError?: string;
  onSelect: (value: string) => void;
  onCustomChange: (value: string) => void;
};

const ModelPicker: React.FC<Props> = ({
  models,
  selected,
  custom,
  useCustom,
  loadError,
  onSelect,
  onCustomChange
}) => {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Model</h2>
      </div>
      {loadError ? <div className="warning warning-block">Model list failed: {loadError}</div> : null}
      <div className="model-row">
        <label className="field model-field">
          <span>OpenRouter model</span>
        <select className="select" value={useCustom ? 'custom' : selected} onChange={(e) => onSelect(e.target.value)}>
          {models.map((model) => (
            <option key={model.id} value={model.id}>
              {model.name ? `${model.name} (${model.id})` : model.id}
            </option>
          ))}
          <option value="custom">Custom</option>
        </select>
        </label>
        {useCustom ? (
          <label className="field model-field custom-model-field">
            <span>Custom model ID</span>
            <input
              className="input"
              placeholder="custom/model-id"
              value={custom}
              onChange={(e) => onCustomChange(e.target.value)}
            />
          </label>
        ) : null}
      </div>
    </section>
  );
};

export default ModelPicker;
