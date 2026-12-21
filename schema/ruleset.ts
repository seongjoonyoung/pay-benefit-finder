import type { Rule } from './rule';

/** 규칙끼리의 참조를 검사하고 오류 문구 목록을 돌려준다. */
export function validateRuleSet(rules: Rule[]): string[] {
  const errors: string[] = [];
  const byId = new Map<string, Rule>();

  for (const rule of rules) {
    if (byId.has(rule.id)) errors.push(`${rule.id}: id가 중복됨`);
    byId.set(rule.id, rule);
  }

  for (const rule of rules) {
    for (const otherId of rule.stacksWith) {
      const other = byId.get(otherId);
      if (!other) {
        errors.push(`${rule.id}: stacksWith의 ${otherId} 규칙이 없음`);
        continue;
      }
      if (!other.stacksWith.includes(rule.id)) {
        errors.push(`${rule.id} → ${otherId}: stacksWith가 ${otherId}에는 없음`);
      }
      if (other.group === rule.group) {
        errors.push(`${rule.id} → ${otherId}: 같은 group끼리는 중복할 수 없음`);
      }
    }
    for (const otherId of rule.stacksUnverified) {
      if (!byId.has(otherId)) {
        errors.push(`${rule.id}: stacksUnverified의 ${otherId} 규칙이 없음`);
      }
    }
  }

  return errors;
}
