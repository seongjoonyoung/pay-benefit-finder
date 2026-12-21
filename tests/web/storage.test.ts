import { describe, expect, it } from 'vitest';
import { loadState, saveState, STORAGE_KEY, type StoredState } from '../../web/src/storage';
import { seoulToday } from '../../web/src/today';
import { testWallet } from '../helpers/wallet';

const today = '2026-12-21';
const tomorrow = '2026-12-22';
const line = { name: '일반', category: 'regular' as const, amount: 5000 };

const state = (overrides: Partial<StoredState> = {}): StoredState => ({
  version: 1,
  walletDate: today,
  wallet: testWallet(),
  cart: { date: today, lines: [line] },
  ...overrides,
});

describe('저장과 불러오기', () => {
  it('저장한 값을 그대로 불러온다', () => {
    saveState(state());
    expect(loadState(today)).toEqual({ state: state(), staleCart: false });
  });

  it('처음 열면 빈 지갑과 빈 장바구니', () => {
    expect(loadState(today).state).toEqual(state({ wallet: {}, cart: { date: today, lines: [] } }));
  });

  it.each([
    ['깨진 JSON', '{oops'],
    ['알 수 없는 버전', JSON.stringify({ ...state(), version: 99 })],
    ['형식이 다른 값', JSON.stringify({ ...state(), wallet: { skt: { grade: 1 } } })],
  ])('%s이면 기본값을 쓰고 원본을 백업한다', (_, raw) => {
    localStorage.setItem(STORAGE_KEY, raw);
    expect(loadState(today).state.wallet).toEqual({});
    expect(localStorage.getItem(`${STORAGE_KEY}-backup`)).toBe(raw);
  });
});

describe('날짜가 바뀐 뒤', () => {
  const used = testWallet({
    toss: {
      eligible: true,
      startDate: '2026-12-01',
      usedToday: true,
      accumulated: 3000,
    },
    skt: { grade: 'GOLD', variant: 'discount', usedToday: true },
  });

  it('오늘 사용 여부만 초기화하고 누적 적립은 남긴다', () => {
    saveState(state({ wallet: used }));
    const { wallet, walletDate } = loadState(tomorrow).state;
    expect(walletDate).toBe(tomorrow);
    expect(wallet.toss).toMatchObject({ usedToday: false, accumulated: 3000 });
    expect(wallet.skt.usedToday).toBe(false);
  });

  it('같은 날이면 사용 여부를 유지한다', () => {
    saveState(state({ wallet: used }));
    expect(loadState(today).state.wallet.toss.usedToday).toBe(true);
  });

  it('지난 장바구니는 지우지 않고 staleCart로 알린다', () => {
    saveState(state());
    const loaded = loadState(tomorrow);
    expect(loaded.staleCart).toBe(true);
    expect(loaded.state.cart).toEqual({ date: today, lines: [line] });
  });

  it('빈 장바구니는 날짜가 달라도 묻지 않는다', () => {
    saveState(state({ cart: { date: today, lines: [] } }));
    expect(loadState(tomorrow).staleCart).toBe(false);
  });
});

describe('seoulToday', () => {
  it('UTC 15시는 서울의 다음 날이다', () => {
    expect(seoulToday(new Date('2026-12-21T14:59:59Z'))).toBe('2026-12-21');
    expect(seoulToday(new Date('2026-12-21T15:00:00Z'))).toBe('2026-12-22');
  });
});
