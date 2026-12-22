import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../web/src/App';
import { loadState, saveState, STORAGE_KEY, type StoredState } from '../../web/src/storage';
import { testWallet } from '../helpers/wallet';

// 서울 2026-12-21 정오
const noon = new Date('2026-12-21T03:00:00Z');
const nextDay = new Date('2026-12-22T03:00:00Z');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(noon);
});

const stored = (): StoredState => JSON.parse(localStorage.getItem(STORAGE_KEY)!);
const line = { name: '일반', category: 'regular' as const, amount: 5000 };

function seed(lines = [line], cartDate = '2026-12-21') {
  saveState({
    version: 1,
    walletDate: '2026-12-21',
    wallet: testWallet(),
    cart: { date: cartDate, lines },
  });
}

const tab = (name: string) => screen.getByRole('tab', { name: new RegExp(`^${name}`) });
const button = (name: string) => screen.getByRole('button', { name });

async function openResult() {
  const user = userEvent.setup();
  render(<App />);
  await user.click(tab('결과'));
  return user;
}

describe('App', () => {
  it('처음 열면 지갑부터 설정한다', () => {
    render(<App />);
    expect(tab('지갑')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/먼저 내 혜택을 설정하세요/)).toBeInTheDocument();
  });

  it('지갑이 있으면 장바구니부터 열고, 방향키로 탭을 옮긴다', async () => {
    seed([]);
    const user = userEvent.setup();
    render(<App />);
    expect(tab('장바구니')).toHaveAttribute('aria-selected', 'true');
    tab('장바구니').focus();
    await user.keyboard('{ArrowRight}');
    expect(tab('결과')).toHaveFocus();
    expect(tab('결과')).toHaveAttribute('aria-selected', 'true');
  });

  it('1순위로 결제하면 토스 사용과 누적을 반영하고 장바구니를 비운다', async () => {
    seed();
    const user = await openResult();
    await user.click(button('1순위 방법으로 결제함'));

    expect(stored().wallet.toss).toMatchObject({ usedToday: true, accumulated: 1000 });
    expect(stored().wallet.skt.usedToday).toBe(false);
    expect(stored().cart.lines).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent('반영했어요');
  });

  it('되돌리기는 장바구니와 지갑을 함께 원래대로 돌린다', async () => {
    seed();
    const user = await openResult();
    await user.click(button('1순위 방법으로 결제함'));
    await user.click(button('되돌리기'));

    expect(stored().cart.lines).toEqual([line]);
    expect(stored().wallet).toEqual(testWallet());
    expect(screen.getByRole('region', { name: '1순위' })).toHaveTextContent(
      '토스 페이스페이(얼굴 결제)',
    );
    expect(screen.queryByRole('button', { name: '되돌리기' })).not.toBeInTheDocument();

    await user.click(tab('장바구니'));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    await user.click(tab('지갑'));
    const toss = within(screen.getByRole('group', { name: '토스' }));
    expect(toss.getByRole('checkbox', { name: '오늘 이미 사용함' })).not.toBeChecked();
    expect(toss.getByLabelText('지금까지 받은 금액(원)')).toHaveValue('0');
  });

  it('2순위(T+지역화폐)로 결제하면 T만 사용 처리하고 토스는 그대로', async () => {
    seed();
    const user = await openResult();
    await user.click(button('2순위 방법으로 결제함'));

    expect(stored().wallet.skt.usedToday).toBe(true);
    expect(stored().wallet.toss).toEqual(testWallet().toss);
    expect(stored().wallet.cu).toEqual(testWallet().cu);
  });

  it('장바구니를 고치면 되돌리기가 사라진다', async () => {
    seed();
    const user = await openResult();
    await user.click(button('1순위 방법으로 결제함'));
    await user.click(tab('장바구니'));
    await user.type(screen.getByLabelText('금액(원)'), '1000');
    await user.click(button('일반 추가'));
    expect(screen.queryByRole('button', { name: '되돌리기' })).not.toBeInTheDocument();
  });

  describe('지난 장바구니', () => {
    const question = '12월 21일 장바구니가 있어요. 비울까요?';

    function openNextDay() {
      seed();
      vi.setSystemTime(nextDay);
      render(<App />);
      return userEvent.setup();
    }

    it('비우기를 누르면 장바구니를 비운다', async () => {
      const user = openNextDay();
      expect(screen.getByRole('alertdialog', { name: question })).toBeInTheDocument();
      await user.click(button('비우기'));
      expect(stored().cart.lines).toEqual([]);
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    it('그대로 두기를 누르면 줄을 남기고 다시 묻지 않는다', async () => {
      const user = openNextDay();
      await user.click(button('그대로 두기'));
      expect(stored().cart).toEqual({ date: '2026-12-22', lines: [line] });
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(loadState('2026-12-22').staleCart).toBe(false);
    });

    it('며칠 지난 장바구니는 그 날짜로 묻고, 한 자리 월·일은 0 없이 쓴다', () => {
      seed([line], '2026-12-09');
      vi.setSystemTime(nextDay);
      render(<App />);
      expect(
        screen.getByRole('alertdialog', { name: '12월 9일 장바구니가 있어요. 비울까요?' }),
      ).toBeInTheDocument();
    });

    it('같은 날에는 묻지 않는다', () => {
      seed();
      render(<App />);
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
  });

  describe('켜 둔 채 날짜가 바뀌면', () => {
    async function payThenWait() {
      seed();
      const user = await openResult();
      await user.click(button('2순위 방법으로 결제함'));
      vi.setSystemTime(nextDay);
      return user;
    }

    it('화면으로 돌아올 때 오늘 사용 여부를 초기화한다', async () => {
      await payThenWait();
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
      expect(stored().walletDate).toBe('2026-12-22');
      expect(stored().wallet.skt.usedToday).toBe(false);
      expect(screen.queryByRole('button', { name: '되돌리기' })).not.toBeInTheDocument();
    });

    it('어제 계산한 결과로는 결제 처리하지 않는다', async () => {
      seed();
      const user = await openResult();
      vi.setSystemTime(nextDay);
      await user.click(button('1순위 방법으로 결제함'));
      expect(stored().wallet.toss.usedToday).toBe(false);
      expect(stored().cart.lines).toEqual([line]);
      expect(screen.getByRole('status')).toHaveTextContent('날짜가 바뀌어 다시 계산했어요');
    });
  });
});
