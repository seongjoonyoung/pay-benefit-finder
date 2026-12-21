import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { z } from 'zod';
import { ruleSchema, type Rule } from '../schema/rule';
import { validateRuleSet } from '../schema/ruleset';
import { storeSchema } from '../schema/store';

const dataDir = join(import.meta.dirname, '..', 'data');
const errors: string[] = [];
let count = 0;

function readAll<T extends z.ZodType>(folder: string, schema: T): z.output<T>[] {
  const dir = join(dataDir, folder);
  if (!existsSync(dir)) return [];
  const items: z.output<T>[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    count += 1;
    const label = `data/${folder}/${file}`;
    try {
      const result = schema.safeParse(JSON.parse(readFileSync(join(dir, file), 'utf8')));
      if (result.success) items.push(result.data);
      else {
        for (const issue of result.error.issues) {
          errors.push(`${label}: ${issue.path.join('.')} ${issue.message}`);
        }
      }
    } catch (error) {
      errors.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return items;
}

const stores = readAll('stores', storeSchema);
const rules: Rule[] = readAll('providers', ruleSchema);

errors.push(...validateRuleSet(rules));
for (const rule of rules) {
  if (!stores.some((store) => store.brand === rule.store.brand)) {
    errors.push(`${rule.id}: data/stores/에 ${rule.store.brand} 매장이 없음`);
  }
}

for (const error of errors) console.error(error);
console.log(`JSON 파일 ${count}개 검사, 오류 ${errors.length}개`);
if (errors.length > 0) process.exitCode = 1;
