import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// 지금은 JSON 파싱만 확인한다. 스키마 검사는 CLAUDE.md의 TODO 참고.
const dataDir = join(import.meta.dirname, '..', 'data');

const files = existsSync(dataDir)
  ? readdirSync(dataDir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json'))
  : [];

let failed = 0;
for (const file of files) {
  try {
    JSON.parse(readFileSync(join(dataDir, file), 'utf8'));
  } catch (error) {
    failed += 1;
    console.error(`data/${file}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

console.log(`JSON 파일 ${files.length}개 검사, 실패 ${failed}개`);
if (failed > 0) process.exitCode = 1;
