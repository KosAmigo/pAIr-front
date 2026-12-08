# Development Rules

## Frontend
- Use React and TypeScript.
- Keep components small and reusable.
- Separate API calls from UI components.
- Handle loading and error states.
- 과제·개발·비개발·자가진단·실전 아이콘은 `components/domainIcons`에서만 가져온다.
- 누르면 글자가 바뀌는 버튼·토글(예: 자가진단/실전 선택에 따라 '실전으로 올리기'↔'자가진단으로 올리기')은 가장 긴 글자 기준으로 폭을 고정(`w-[..px]`, `min-w`)해서 주변 UI가 밀리거나 움직이지 않게 한다. 상태가 바뀌어도 다른 요소의 위치가 그대로인지 확인한다.

## State management (자세한 내용: `pAIr-docs/설계/프런트_상태관리.md`)
- 서버 데이터 조회는 React Query로 한다. `useEffect`에서 API를 불러 `useState`에 담지 않는다.
- 쿼리 키는 `src/data/queryKeys.ts`에 추가하고, 쿼리 옵션(키+함수)은 `src/data/`에 두고 화면은 `useQuery`만 부른다.
- 사용자 화면 데이터는 `freshOnMount`, 폴링은 `refetchInterval`, 변경 후엔 `invalidateQueries`/`setQueryData`.
- 여러 화면이 같이 쓰는 클라이언트 값은 Zustand store(`src/data/credits.ts` 방식). 새 store는 꼭 필요할 때만.
- 로그인은 Context(`AuthProvider`), 한 화면 안의 값은 `useState`. 시험 화면은 화면 훅 + `key={sessionId}`.

## Testing
- Write tests for important business logic.
- Run relevant tests after modifications.
- Run build before completing tasks.
- 화면 확인은 Playwright로 한다: `npm run e2e`(동작 검사), `npm run shots`(스크린샷을 `frontend/.shots/`에 저장, git 에 올리지 않음).

## Token Efficiency
- Inspect only files relevant to the task.
- Avoid reading the entire project repeatedly.
- Do not invoke agents unless necessary.
- Do not generate unnecessary documentation.
- Summarize changed files and test results briefly.
- Ask before large-scale refactoring.

## 규칙 ↔ 막는 검사
`npm run lint`(CI에서도 실행)가 `oxlint`와 `tools/check-rules.mjs`를 돌린다. 기존 위반은 `tools/rules-baseline.json`에 파일별 개수로 허용하고, 새 위반만 실패한다. 위반을 고치면 `node tools/check-rules.mjs --update`로 baseline을 줄인다. 늘리지 않는다.

| 규칙 | 막는 것 | 오류 메시지가 알려주는 대체 |
| --- | --- | --- |
| 쿼리 키는 `src/data/queryKeys.ts`에만 | `check-rules` `query-key-literal` | `queryKeys.xxx` 추가 후 사용 |
| 도메인 아이콘은 `components/domainIcons`에서만 | `check-rules` `domain-icon-import` (lucide의 FileStack·Code2·FileText·UserRoundCheck·Building2 직접 import) | `TaskIcon`·`TRACK_ICON`·`trackIconOf`·`USAGE_ICON` |
| `useEffect`에서 API 불러 `useState`에 담지 않기 | `check-rules` `effect-fetch-state` | `src/data/`에 쿼리 옵션, 화면은 `useQuery` |
| Hook 규칙 | `oxlint` `react/rules-of-hooks` | - |
| 코드 서식(세미콜론 없음, 작은따옴표, 140자 줄바꿈) | `npm run lint`의 `prettier --check` (`npm run format`으로 고침) | `npm run format` |
| 글자가 바뀌는 버튼 폭 고정 | 검사 없음(판단 규칙, 화면 확인) | - |
| 얇은 한글 글꼴 금지 | 검사 없음(현재 위반 0건) | - |
