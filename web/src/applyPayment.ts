import type { Plan } from '../../engine/types';
import type { Rule } from '../../schema/rule';
import type { Wallet } from '../../schema/wallet';

/** 결제한 plan에서 실제로 받은 혜택을 지갑에 반영한 새 지갑을 만든다. */
export function applyPayment(wallet: Wallet, plan: Plan, rules: Rule[]): Wallet {
  const next = { ...wallet };
  for (const benefit of plan.payments.flatMap((p) => p.benefits)) {
    const rule = rules.find((r) => r.id === benefit.ruleId);
    if (!rule) continue;
    const state = { ...next[rule.provider] };
    if (rule.limits.perDay !== null) state.usedToday = true;
    if (rule.limits.maxTotal !== null) {
      state.accumulated = (state.accumulated ?? 0) + benefit.instant + benefit.accrual;
    }
    next[rule.provider] = state;
  }
  return next;
}
