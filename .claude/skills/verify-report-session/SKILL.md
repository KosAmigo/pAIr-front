---
name: verify-report-session
description: 리포트(/report/:id)·대시보드·랭킹 시즌, 콘솔 회차(/console/sessions) 목록·생성·권한을 고친 뒤 확인할 때 쓴다.
---

# 리포트·회차 검증

실행 위치는 `pAIr-front/frontend`. 개발 서버는 spec 이 알아서 띄운다(`playwright.config.ts` 의 webServer, 포트 5179, 이미 떠 있으면 재사용). 크롬은 PC 에 설치된 것을 쓰므로 `playwright install` 을 하지 않는다. API 는 `e2e/mock.ts` 의 `mockApi(page, user?)` 가 `page.route` 로 가로채고 앱 코드에는 아무것도 넣지 않는다. 한 화면만 빨리 보려면 `--project=desktop-1440`(1440x900) 하나만 돌린다. 스크린샷은 사용자가 요청할 때만: `--grep @shot` (`.shots/` 에 저장, git 제외). 평소엔 `--grep-invert @shot`.

## 기능 지도
| 화면 | 주소 | 가는 법 | 정상일 때 보이는 것 |
| --- | --- | --- | --- |
| 리포트 | `/report/101` | 제출 후 이동, 또는 `/reports` 목록 | summary 가 있으면 3줄 요약 카드, 없는 예전 리포트는 카드 없음, MMR 변화 카드 |
| 랭킹·시즌 | `/ranking` | 상단 메뉴 | 시즌 고르기, 지난 시즌 최종 순위·내 결과, 끝난 시즌이 없으면 안내 |
| 회차 목록 | `/console/sessions` | 콘솔 → 회차 | 권한별: ADMIN 은 생성 링크 없음(조회·관리만), MANAGER 는 생성 가능, PROCTOR 는 생성 불가 |
| 회차 만들기 | `/console/sessions/new` | 목록의 생성 | 트랙·폴더로 과제 고르기, 검색, 고른 순서대로 생성, 채점 방식 BATCH 기본 |
| 회차 상세 | `/console/sessions/:sessionId` | 목록에서 선택 | 탭(참가자·감독 등), 응시 상세는 `/attempts/:attemptId` |
| 계정 전환 | `/console/tasks` | 로그아웃 후 다른 계정 로그인 | 이전 계정 데이터가 한 번도 보이지 않음 |

## 명령
```powershell
npx playwright test --project=desktop-1440 e2e/report-summary.spec.ts e2e/report-mmr.spec.ts e2e/season-results.spec.ts e2e/ranking.spec.ts e2e/session-permissions.spec.ts e2e/session-scoring-mode.spec.ts e2e/session-task-folders.spec.ts e2e/session-switch.spec.ts --grep-invert @shot
npm run test:review
```
- 사용자 역할 전환은 `mockApi(page, { id, email, name, role: 'MANAGER', companyId, companyName, emailVerified: true })` 의 두 번째 인자로 한다.
- 끝나면 `npm run build`.
