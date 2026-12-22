import { ruleSchema, type Rule } from '../../schema/rule';

const files = import.meta.glob('../../data/providers/*.json', { eager: true, import: 'default' });

export const rules: Rule[] = Object.keys(files)
  .sort()
  .map((path) => ruleSchema.parse(files[path]));
