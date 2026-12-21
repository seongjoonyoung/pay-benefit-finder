import type { Category, Rule } from '../schema/rule';
import type { Wallet } from '../schema/wallet';

export type { Category, Rule, Wallet };

export interface CartLine {
  name: string;
  category: Category;
  /** 원 단위 정수 */
  amount: number;
}

export interface Options {
  /** Asia/Seoul 기준 오늘 (YYYY-MM-DD) */
  today: string;
  /** 포인트 종류(effect의 point)별 적립가치. 없는 종류는 1.0 */
  accrualValue?: Record<string, number>;
  /** 결제를 한 번 더 나눌 때의 비용(원). 기본 100 */
  splitCost?: number;
  /** 매장 brand. 기본 cu */
  store?: string;
}

export interface Benefit {
  ruleId: string;
  instant: number;
  accrual: number;
  /** 적립가치를 곱한 값 */
  value: number;
}

export interface Payment {
  lines: CartLine[];
  /** 이 결제에 쓰는 규칙. 빈 배열이면 혜택 없는 결제 */
  ruleIds: string[];
  benefits: Benefit[];
  instant: number;
  accrual: number;
}

export interface Plan {
  payments: Payment[];
  instant: number;
  accrual: number;
  /** 즉시할인 + 적립 (원) */
  total: number;
  /** 적립가치와 나눠결제비용을 반영한 순위 점수 */
  score: number;
  todos: string[];
  dailyNotices: string[];
}

export interface Result {
  /** 1순위, 2순위 */
  plans: Plan[];
  needsCheck: string[];
  stale: string[];
  /** 확인되면 더 받을 수 있는 조합 */
  potential: string[];
}
