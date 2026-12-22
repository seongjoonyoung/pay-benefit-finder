import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Wallet } from '../../schema/wallet';
import { WalletForm } from '../../web/src/components/WalletForm';
import { rules } from '../../web/src/rules';
import { fakeKtRule } from './fakeKtRule';

function setup(input = rules) {
  const onChange = vi.fn<(wallet: Wallet) => void>();
  function Harness() {
    const [wallet, setWallet] = useState<Wallet>({});
    return (
      <WalletForm
        rules={input}
        wallet={wallet}
        onChange={(next) => {
          onChange(next);
          setWallet(next);
        }}
      />
    );
  }
  render(<Harness />);
  return { user: userEvent.setup(), last: () => onChange.mock.lastCall?.[0] };
}

const group = (name: RegExp) => within(screen.getByRole('group', { name }));

describe('WalletForm', () => {
  it('라벨로 조건을 입력하면 지갑이 바뀐다', async () => {
    const { user, last } = setup();

    await user.click(screen.getByRole('checkbox', { name: /T멤버십 있음/ }));
    const skt = group(/T멤버십/);
    await user.selectOptions(skt.getByLabelText('등급'), 'GOLD');
    await user.click(skt.getByRole('radio', { name: '할인형' }));
    await user.click(skt.getByRole('checkbox', { name: '오늘 이미 사용함' }));

    await user.click(screen.getByRole('checkbox', { name: /지역화폐 있음/ }));
    await user.type(screen.getByLabelText('충전 인센티브율(%)'), '10');

    await user.click(screen.getByRole('checkbox', { name: /토스 있음/ }));
    const toss = group(/토스/);
    await user.click(toss.getByRole('checkbox', { name: '혜택 대상자' }));
    await user.type(toss.getByLabelText('혜택 시작일'), '2026-12-01');
    await user.type(toss.getByLabelText('지금까지 받은 금액(원)'), '3000');

    expect(last()).toEqual({
      skt: { grade: 'GOLD', variant: 'discount', usedToday: true },
      gg: { incentiveRate: 0.1 },
      toss: { eligible: true, startDate: '2026-12-01', accumulated: 3000 },
    });
  });

  it('보유 체크를 끄면 지갑에서 빠지고 입력칸을 감춘다', async () => {
    const { user, last } = setup();
    const owned = screen.getByRole('checkbox', { name: /T멤버십 있음/ });
    await user.click(owned);
    await user.click(owned);
    expect(last()).toEqual({});
    expect(screen.queryByLabelText('등급')).not.toBeInTheDocument();
  });

  it('새 provider 규칙만 더해도 입력칸이 생긴다', async () => {
    const { user, last } = setup([...rules, fakeKtRule]);

    await user.click(screen.getByRole('checkbox', { name: 'kt 있음' }));
    const kt = group(/^kt$/);
    const grade = kt.getByLabelText('등급');
    expect(
      within(grade)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['선택하세요', 'VVIP', '그 외 등급']);

    await user.selectOptions(grade, 'VVIP');
    await user.click(kt.getByRole('checkbox', { name: '참여하기 누름' }));
    await user.click(kt.getByRole('checkbox', { name: '오늘 이미 사용함' }));

    expect(last()).toEqual({ kt: { grade: 'VVIP', activated: true, usedToday: true } });
  });

  it('다섯 자리 연도는 저장하지 않는다', async () => {
    const { user, last } = setup();
    await user.click(screen.getByRole('checkbox', { name: '토스 있음' }));
    fireEvent.change(screen.getByLabelText('혜택 시작일'), { target: { value: '20261-12-01' } });
    expect(last()).toEqual({ toss: {} });
  });
});
