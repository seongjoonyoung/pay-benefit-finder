import type { Rule } from './types';

/** 한 결제에서 함께 쓸 수 있는 규칙 조합 */
export type Option = Rule[];

function canStack(a: Rule, b: Rule): boolean {
  return a.group !== b.group && a.stacksWith.includes(b.id) && b.stacksWith.includes(a.id);
}

/** 몇 번을 써도 줄지 않는 혜택 */
function isUnlimited(rule: Rule): boolean {
  const { perDay, maxPerDay, maxTotal } = rule.limits;
  return perDay === null && maxPerDay === null && maxTotal === null;
}

export function buildOptions(rules: Rule[]): Option[] {
  const memberships = rules.filter((r) => r.group === 'membership');
  const payments = rules.filter((r) => r.group === 'payment');
  const all: Option[] = [[], ...rules.map((r) => [r])];
  for (const m of memberships) {
    for (const p of payments) {
      if (canStack(m, p)) all.push([m, p]);
    }
  }

  // 한도 없는 혜택만 더 붙는 조합이 있으면 작은 조합은 고를 이유가 없다.
  return all.filter(
    (small) =>
      !all.some(
        (big) =>
          big.length > small.length &&
          small.every((r) => big.includes(r)) &&
          big.every((r) => small.includes(r) || isUnlimited(r)),
      ),
  );
}
