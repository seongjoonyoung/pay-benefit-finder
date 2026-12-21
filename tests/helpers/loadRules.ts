import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ruleSchema, type Rule } from '../../schema/rule';

const providersDir = join(import.meta.dirname, '..', '..', 'data', 'providers');

export function loadRules(): Rule[] {
  return readdirSync(providersDir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => ruleSchema.parse(JSON.parse(readFileSync(join(providersDir, file), 'utf8'))));
}
