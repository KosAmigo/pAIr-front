---
name: verify-task-generation
description: 과제 자동 생성 폼·만드는 중인 작업 목록/상세 화면(/console/tasks/new, /console/tasks/generating)을 고친 뒤 동작을 확인할 때 쓴다.
---

# 과제 생성·만드는 중 화면 검증

실행 위치는 `pAIr-front/frontend`. 개발 서버는 spec 이 알아서 띄운다(`playwright.config.ts` 의 webServer, 포트 5179, 이미 떠 있으면 재사용). 크롬은 PC 에 설치된 것을 쓰므로 `playwright install` 을 하지 않는다. API 는 `e2e/mock.ts` 의 `mockApi(page, user?)` 가 `page.route` 로 가로채고 앱 코드에는 아무것도 넣지 않는다. 한 화면만 빨리 보려면 `--project=desktop-1440`(1440x900) 하나만 돌린다. 스크린샷은 사용자가 요청할 때만: `--grep @shot` (`.shots/` 에 저장, git 제외). 평소엔 `--grep-invert @shot`.

## 기능 지도
| 화면 | 주소 | 가는 법 | 정상일 때 보이는 것 |
| --- | --- | --- | --- |
| 과제 만들기 | `/console/tasks/new` | 콘솔 → 과제 → 만들기 | 자동 생성 폼(절약 기본, 방식·마감 펼침), 개수 스테퍼(+/−, 끝값 비활성, 직접 입력), 예상 비용 |
| 주제 미리보기 | 같은 화면 | 폼에서 미리보기 | 주제 카드, 카드 빼기, 다시 받기(exclude 전송), 만들기 → 새 페이지로 이동 |
| 만드는 중 목록 | `/console/tasks/generating` | 과제 화면의 만드는 중 버튼(배지 = 대기+진행 개수) | 작업 목록, 고른 작업은 `?job=` 에 남음 |
| 작업 상세 | `/console/tasks/generating?job=<id>` | 목록에서 작업 선택 | 단계 아이콘·진행 막대, 탭(설계도 먼저, `?tab=` 유지, 방향키·Home/End), 끝나면 검수하기·미리보기 링크, 검사 실패 시 자동 확인 탭 먼저 |
| 오류 경로 | 같은 화면 | mock 의 `estimateFails` 등 | 비용 조회 실패·이미 시작해 취소 불가(409)·배치 대기(waitingBatch)를 쉬운 말로 안내 |

## 명령
```powershell
npx playwright test --project=desktop-1440 e2e/task-auto-gen.spec.ts e2e/task-generating.spec.ts e2e/task-gen-cost.spec.ts e2e/task-console.spec.ts --grep-invert @shot
```
- 조작 근거는 위 spec 들. 새 확인이 필요하면 같은 spec 에 `mockApi` 로 시나리오를 더한다(새 도구를 만들지 않는다).
- 단위 로직: `npm run test:task-gen`.
- 크레딧 조회 실패 콘솔 로그(`크레딧 잔액 응답이 올바르지 않습니다`)는 mock 이 크레딧을 안 줘서 나는 것이라 무시한다.
- 끝나면 `npm run build`.
