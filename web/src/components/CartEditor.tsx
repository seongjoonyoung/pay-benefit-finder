import { useId, useRef, useState } from 'react';
import type { CartLine, Category } from '../../../engine/types';
import { CATEGORY_LABEL, won } from '../format';
import { MAX_LINES } from '../storage';

interface Props {
  lines: CartLine[];
  onChange: (lines: CartLine[]) => void;
}

export function CartEditor({ lines, onChange }: Props) {
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const full = lines.length >= MAX_LINES;

  const add = (category: Category) => {
    const digits = text.replaceAll(',', '').trim();
    const amount = /^\d{1,9}$/.test(digits) ? Number(digits) : 0;
    if (amount <= 0) {
      setInvalid(true);
    } else {
      onChange([...lines, { name: CATEGORY_LABEL[category], category, amount }]);
      setText('');
      setInvalid(false);
    }
    input.current?.focus();
  };

  return (
    <section aria-label="장바구니">
      <label className="field">
        <span>금액(원)</span>
        <input
          ref={input}
          className="amount"
          type="text"
          inputMode="numeric"
          value={text}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      {invalid && (
        <p id={errorId} role="alert" className="error">
          ⚠ 금액은 1원 이상의 정수로 입력하세요.
        </p>
      )}
      <div className="categories">
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((category) => (
          <button key={category} type="button" disabled={full} onClick={() => add(category)}>
            {CATEGORY_LABEL[category]} 추가
          </button>
        ))}
      </div>
      {full && <p>품목은 {MAX_LINES}줄까지 넣을 수 있어요.</p>}

      {lines.length === 0 ? (
        <p>금액을 넣고 종류 버튼을 누르세요.</p>
      ) : (
        <>
          <ul className="lines">
            {lines.map((line, index) => {
              const title = `${CATEGORY_LABEL[line.category]} ${won(line.amount)}`;
              return (
                <li key={index}>
                  <span>{title}</span>
                  <button
                    type="button"
                    aria-label={`${index + 1}번째 줄 ${title} 삭제`}
                    onClick={() => onChange(lines.filter((_, i) => i !== index))}
                  >
                    삭제
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="sum">합계 {won(lines.reduce((sum, l) => sum + l.amount, 0))}</p>
        </>
      )}
    </section>
  );
}
