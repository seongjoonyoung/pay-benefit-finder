import { useId, useState } from 'react';
import type { Rule } from '../../../schema/rule';
import type { BenefitState, Wallet } from '../../../schema/wallet';
import { deriveWalletFields, type Field } from '../walletFields';

type Value = string | number | boolean | undefined;

interface NumberInputProps {
  label: string;
  value: number | undefined;
  pattern: RegExp;
  inputMode: 'numeric' | 'decimal';
  parse: (text: string) => number | undefined;
  format: (value: number) => string;
  onChange: (value: number | undefined) => void;
}

function NumberInput({ label, value, pattern, inputMode, ...props }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  // "1." 같은 입력 중 글자는 살리고, 값이 밖에서 바뀌면 그 값을 보여준다.
  const shown =
    draft !== null && props.parse(draft) === value
      ? draft
      : value === undefined
        ? ''
        : props.format(value);

  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="text"
        inputMode={inputMode}
        value={shown}
        onChange={(event) => {
          const text = event.target.value;
          if (!pattern.test(text)) return;
          setDraft(text);
          props.onChange(props.parse(text));
        }}
      />
    </label>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: Value;
  onChange: (value: Value) => void;
}) {
  const name = useId();

  switch (field.type) {
    case 'checkbox':
      return (
        <label className="check">
          <input
            type="checkbox"
            checked={value === true}
            onChange={(event) => onChange(event.target.checked)}
          />
          {field.label}
        </label>
      );
    case 'select':
      return (
        <label className="field">
          <span>{field.label}</span>
          <select
            value={(value as string | undefined) ?? ''}
            onChange={(event) => onChange(event.target.value || undefined)}
          >
            <option value="">선택하세요</option>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      );
    case 'radio':
      return (
        <fieldset className="radios">
          <legend>{field.label}</legend>
          {[...field.options, { value: '', label: '모름' }].map((o) => (
            <label key={o.value} className="check">
              <input
                type="radio"
                name={name}
                checked={(value ?? '') === o.value}
                onChange={() => onChange(o.value || undefined)}
              />
              {o.label}
            </label>
          ))}
        </fieldset>
      );
    case 'date':
      return (
        <label className="field">
          <span>{field.label}</span>
          <input
            type="date"
            max="9999-12-31"
            value={(value as string | undefined) ?? ''}
            onChange={(event) => {
              // 다섯 자리 연도는 저장 형식에 맞지 않아 다음에 열 때 지갑을 못 읽는다.
              const date = event.target.value;
              if (date === '') onChange(undefined);
              else if (/^\d{4}-/.test(date)) onChange(date);
            }}
          />
        </label>
      );
    case 'percent':
      return (
        <NumberInput
          label={field.label}
          value={value as number | undefined}
          inputMode="decimal"
          pattern={/^(100|\d{0,2}(\.\d{0,2})?)$/}
          parse={(text) => (text === '' || text === '.' ? undefined : Number(text) / 100)}
          format={(rate) => String(Math.round(rate * 10_000) / 100)}
          onChange={onChange}
        />
      );
    case 'won':
      return (
        <NumberInput
          label={field.label}
          value={value as number | undefined}
          inputMode="numeric"
          pattern={/^\d{0,9}$/}
          parse={(text) => (text === '' ? undefined : Number(text))}
          format={String}
          onChange={onChange}
        />
      );
  }
}

interface Props {
  rules: Rule[];
  wallet: Wallet;
  onChange: (wallet: Wallet) => void;
}

export function WalletForm({ rules, wallet, onChange }: Props) {
  const setOwned = (provider: string, owned: boolean) => {
    const next = { ...wallet };
    if (owned) next[provider] = {};
    else delete next[provider];
    onChange(next);
  };

  const setValue = (provider: string, key: keyof BenefitState, value: Value) => {
    const state: Record<string, Value> = { ...wallet[provider], [key]: value };
    if (value === undefined) delete state[key];
    onChange({ ...wallet, [provider]: state as BenefitState });
  };

  return (
    <form onSubmit={(event) => event.preventDefault()}>
      {deriveWalletFields(rules).map(({ provider, title, fields }) => (
        <fieldset key={provider} className="card">
          <legend>{title}</legend>
          <label className="check">
            <input
              type="checkbox"
              checked={provider in wallet}
              onChange={(event) => setOwned(provider, event.target.checked)}
            />
            {title} 있음
          </label>
          {provider in wallet &&
            fields.map((field) => (
              <FieldInput
                key={field.key}
                field={field}
                value={wallet[provider][field.key]}
                onChange={(value) => setValue(provider, field.key, value)}
              />
            ))}
        </fieldset>
      ))}
    </form>
  );
}
