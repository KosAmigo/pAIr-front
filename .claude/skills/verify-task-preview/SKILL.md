---
name: verify-task-preview
description: 콘솔의 과제 미리보기 화면(/console/tasks/:id/preview)과 과제 목록·상세·검수 탭을 고친 뒤 확인할 때 쓴다.
---

# 과제 미리보기·콘솔 과제 화면 검증

실행 위치는 `pAIr-front/frontend`. 개발 서버는 spec 이 알아서 띄운다(`playwright.config.ts` 의 webServer, 포트 5179, 이미 떠 있으면 재사용). 크롬은 PC 에 설치된 것을 쓰므로 `playwright install` 을 하지 않는다. API 는 `e2e/mock.ts` 의 `mockApi(page, user?)` 가 `page.route` 로 가로채고 앱 코드에는 아무것도 넣지 않는다. 한 화면만 빨리 보려면 `--project=desktop-1440`(1440x900) 하나만 돌린다. 스크린샷은 사용자가 요청할 때만: `--grep @shot` (`.shots/` 에 저장, git 제외). 평소엔 `--grep-invert @shot`.

## 기능 지도
| 화면 | 주소 | 가는 법 | 정상일 때 보이는 것 |
| --- | --- | --- | --- |
| 과제 목록 | `/console/tasks` | 콘솔 → 과제 | 직군·시간 폴더, 카드(검수 전/공개), 검색 |
| 과제 상세 | `/console/tasks/:taskId` | 카드 클릭 | 요약+정의, 검수 탭(자료·파일·문항) |
| 개발 과제 미리보기 | `/console/tasks/A1/preview` | 상세의 미리보기 링크 | 실제 응시 화면 틀, 막힌 버튼(저장·제출 안 감), 언어 선택(언어판이 없으면 비활성 "없음") |
| 비개발 과제 미리보기 | `/console/tasks/B1/preview` | 같은 | 문항·자료 PDF 목록, 저장 요청이 가지 않음 |

mock 과제 id: 개발 A1·A22, 비개발 B1, 실전 C1, 검수 전 D1·D22 (`e2e/mock.ts` 의 `TASKS`).

## 명령
```powershell
npx playwright test --project=desktop-1440 e2e/task-preview.spec.ts e2e/task-console.spec.ts e2e/task-cards-visible.spec.ts e2e/task-review-head.spec.ts e2e/console-review-tabs.spec.ts e2e/task-search.spec.ts --grep-invert @shot
```
미리보기 모습만 눈으로 볼 때(요청 시): `npx playwright test --project=desktop-1440 e2e/task-preview.spec.ts --grep @shot` → `.shots/task-preview/`.
끝나면 `npm run build`.
