# CLAUDE.md

CU에서 결제할 때 가장 유리한 결제법을 알려주는 웹앱. 지금은 뼈대만 있다 (SPEC 10장 3단계).

## 지켜야 할 것

- `SPEC.md`를 기준으로 작업한다.
- `engine/`은 화면 코드를 import하지 않는다. 새 혜택은 `data/`만 고쳐서 추가한다.
- 작업을 끝내기 전에 `npm test`와 타입 검사(`npm run typecheck`)를 돌린다.
- 확인 안 된 혜택 조건을 추측해서 `confirmed`로 넣지 않는다.

## 실행 명령어

Node 버전은 `.nvmrc`를 따른다.

| 명령                     | 하는 일                     |
| ------------------------ | --------------------------- |
| `npm ci`                 | 의존성 설치                 |
| `npm run dev`            | 개발 서버                   |
| `npm run build`          | 타입 검사 후 `dist/`에 빌드 |
| `npm test`               | Vitest                      |
| `npm run lint`           | ESLint + Prettier 검사      |
| `npx prettier --write .` | 포맷 고치기                 |
| `npm run typecheck`      | 타입 검사                   |
| `npm run validate:data`  | `data/`의 JSON 파싱 확인    |

## 폴더

- `engine/` 계산 (순수 함수, React·브라우저·Node API 없음)
- `data/providers/` 혜택 규칙 JSON, `data/stores/` 매장 정보
- `schema/` Zod 스키마
- `tests/` 테스트
- `web/` 화면 (React + Vite)
- `fixtures/` 예시 데이터 (가짜 값만)
- `scripts/` 검사 스크립트

## 작업 규칙

- 기능마다 브랜치를 만들고 PR로 합친다. PR 설명에 무엇을 왜 바꿨는지 남긴다.
- 커밋 메시지는 Conventional Commits(`feat:`, `fix:`, `data:`, `test:`, `docs:`) + 한국어 설명. 혜택 데이터 변경은 `data:`.
- 계산 규칙을 바꿀 때는 테스트 케이스를 먼저 추가하고 고친다.
- 코드·변수명은 영어, 문서·화면 문구·커밋 설명은 한국어.
- 개인 지갑 값(등급, 지역, 토스 시작일 등)과 앱 화면 캡처는 커밋하지 않는다. 규칙에는 출처 링크와 확인일만 남긴다.
- TypeScript는 `~6.0`을 유지한다. `typescript-eslint`가 7.x를 지원하기 전에는 올리지 않는다.

## TODO (4단계)

- [x] `schema/`에 Zod 규칙 스키마 작성 (SPEC 5장), `validate:data`에 연결
- [x] `stacksWith` 양방향 검사: 한쪽 규칙에만 있으면 실패 (SPEC 6장)
