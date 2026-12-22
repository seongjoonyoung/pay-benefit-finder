import type { CartLine } from '../../engine/types';
import type { Rule } from '../../schema/rule';
import type { Wallet } from '../../schema/wallet';
import { walletLabels } from './walletLabels';

/**
 * 지갑에 넣은 혜택인데 등급·유형을 안 정해서 계산에서 빠진 규칙을 알려 준다.
 * 엔진은 조건이 안 맞는 규칙을 조용히 빼기 때문에, 화면에서 따로 짚는다.
 */
export function walletHints(rules: Rule[], wallet: Wallet, lines: CartLine[]): string[] {
  const hints = new Set<string>();
  for (const rule of rules) {
    const state = wallet[rule.provider];
    const { grade, variant } = rule.requires;
    if (!state) continue;

    const unset =
      (grade !== undefined && state.grade === undefined) ||
      (variant !== undefined && state.variant === undefined);
    const usable = lines.some((line) => !rule.excludes.some((e) => e.category === line.category));
    if (!unset || !usable) continue;

    const labels = walletLabels[rule.provider];
    const title = labels?.title ?? rule.name ?? rule.provider;
    hints.add(labels?.unsetHint ?? `${title} 정보를 설정하면 더 받을 수 있어요`);
  }
  return [...hints];
}
