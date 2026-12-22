import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { CartLine } from '../../engine/types';
import { CartEditor } from '../../web/src/components/CartEditor';

function setup() {
  function Harness() {
    const [lines, setLines] = useState<CartLine[]>([]);
    return <CartEditor lines={lines} onChange={setLines} />;
  }
  render(<Harness />);
  return {
    user: userEvent.setup(),
    input: screen.getByLabelText('금액(원)'),
    button: (name: RegExp) => screen.getByRole('button', { name }),
    items: () => screen.queryAllByRole('listitem').map((li) => li.textContent),
  };
}

describe('CartEditor', () => {
  it('금액을 넣고 종류 버튼으로 줄을 추가하고 삭제한다', async () => {
    const { user, input, button, items } = setup();
    expect(input).toHaveAttribute('inputmode', 'numeric');

    await user.type(input, '4000');
    await user.click(button(/^일반/));
    await user.type(input, '3000');
    await user.click(button(/^행사/));
    await user.type(input, '8000');
    await user.click(button(/^주류/));

    expect(items()).toEqual(['일반 4,000원삭제', '행사(1+1·2+1) 3,000원삭제', '주류 8,000원삭제']);
    expect(input).toHaveValue('');
    expect(screen.getByText('합계 15,000원')).toBeInTheDocument();

    await user.click(button(/행사\(1\+1·2\+1\) 3,000원 삭제/));
    expect(items()).toHaveLength(2);
  });

  it.each(['', '0', '1.5', '-100', 'abc'])('잘못된 금액 "%s"은 막고 알려준다', async (text) => {
    const { user, input, button, items } = setup();
    if (text) await user.type(input, text);
    await user.click(button(/^일반/));
    expect(items()).toEqual([]);
    expect(screen.getByRole('alert')).toHaveTextContent('1원 이상의 정수');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('10줄까지만 추가한다', async () => {
    const { user, input, button, items } = setup();
    for (let i = 0; i < 10; i += 1) {
      await user.type(input, '1000');
      await user.click(button(/^일반/));
    }
    expect(items()).toHaveLength(10);
    expect(button(/^일반/)).toBeDisabled();
    expect(screen.getByText(/10줄까지/)).toBeInTheDocument();
  });

  it('키보드만으로 추가한다', async () => {
    const { user, input, items } = setup();
    input.focus();
    await user.keyboard('2,000');
    await user.tab();
    await user.keyboard('{Enter}');
    expect(items()).toEqual(['일반 2,000원삭제']);
  });
});
