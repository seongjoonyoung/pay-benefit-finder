import { z } from 'zod';
import { categorySchema } from '../../schema/rule';
import { walletSchema, type Wallet } from '../../schema/wallet';

export const STORAGE_KEY = 'pay-benefit-finder';
export const MAX_LINES = 10;
const VERSION = 1;

const cartSchema = z.strictObject({
  /** 마지막으로 장바구니를 고친 날 (Asia/Seoul) */
  date: z.iso.date(),
  lines: z
    .array(
      z.strictObject({
        name: z.string(),
        category: categorySchema,
        amount: z.int().positive(),
      }),
    )
    .max(MAX_LINES),
});

const stateSchema = z.strictObject({
  version: z.literal(VERSION),
  /** wallet의 usedToday가 가리키는 날 */
  walletDate: z.iso.date(),
  wallet: walletSchema,
  cart: cartSchema,
});

export type StoredState = z.infer<typeof stateSchema>;

/** 버전 n의 값을 n+1로 바꾸는 함수. 저장 형식을 바꿀 때 여기에 추가한다. */
const migrations: Record<number, (old: object) => object> = {};

function parse(raw: string): StoredState {
  let data = JSON.parse(raw);
  while (migrations[data.version]) data = migrations[data.version](data);
  return stateSchema.parse(data);
}

function emptyState(today: string): StoredState {
  return { version: VERSION, walletDate: today, wallet: {}, cart: { date: today, lines: [] } };
}

function read(today: string): StoredState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    return raw === null ? emptyState(today) : parse(raw);
  } catch {
    // 읽지 못한 값은 덮어쓰기 전에 남겨 둔다.
    if (raw !== null) write(`${STORAGE_KEY}-backup`, raw);
    return emptyState(today);
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 저장 공간이 없거나 막혀 있어도 화면은 계속 쓸 수 있어야 한다.
  }
}

/** 날짜가 바뀌었으면 오늘 사용 여부를 초기화한다. */
export function resetDaily(wallet: Wallet): Wallet {
  return Object.fromEntries(
    Object.entries(wallet).map(([provider, state]) => [
      provider,
      state.usedToday ? { ...state, usedToday: false } : state,
    ]),
  );
}

/** 장바구니가 지갑의 오늘보다 지난 날의 것인지 */
export function isStaleCart({ cart, walletDate }: StoredState): boolean {
  return cart.lines.length > 0 && cart.date !== walletDate;
}

export function loadState(today: string): { state: StoredState; staleCart: boolean } {
  const stored = read(today);
  const state =
    stored.walletDate === today
      ? stored
      : { ...stored, walletDate: today, wallet: resetDaily(stored.wallet) };
  return { state, staleCart: isStaleCart(state) };
}

export function saveState(state: StoredState): void {
  write(STORAGE_KEY, JSON.stringify(state));
}
