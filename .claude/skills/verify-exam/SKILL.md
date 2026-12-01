---
name: verify-exam
description: 응시 화면(/exam/:id)·자가진단 셸·편집기·AI 질문·제출 흐름을 고친 뒤 확인할 때 쓴다.
---

# 응시 화면 검증

실행 위치는 `pAIr-front/frontend`. 개발 서버는 spec 이 알아서 띄운다(`playwright.config.ts` 의 webServer, 포트 5179, 이미 떠 있으면 재사용). 크롬은 PC 에 설치된 것을 쓰므로 `playwright install` 을 하지 않는다. API 는 `e2e/mock.ts` 의 `mockApi(page, user?)` 가 `page.route` 로 가로채고 앱 코드에는 아무것도 넣지 않는다. 한 화면만 빨리 보려면 `--project=desktop-1440`(1440x900) 하나만 돌린다. 스크린샷은 사용자가 요청할 때만: `--grep @shot` (`.shots/` 에 저장, git 제외). 평소엔 `--grep-invert @shot`.

## 기능 지도
| 화면 | 주소 | 가는 법 | 정상일 때 보이는 것 |
| --- | --- | --- | --- |
| 새 응시 | `/exam/new?task=<id>` | 과제 목록(`/tasks`)에서 시작 | 과제 선택 후 응시 생성 → `/exam/<sessionId>` |
| 자가진단 응시 | `/exam/101` | 위에서 이동 | 응시 화면과 남은 시간, 감독 요청(heartbeat·proctor)은 가지 않음 |
| 편집기 | 같은 화면 | 파일에 글 입력 | 약 2초 뒤 파일 저장 요청 |
| AI 질문 | 같은 화면 | 질문 입력 | 답변이 나오고 크레딧 재조회 |
| 제출 | 같은 화면 | 제출 버튼 | 후속 질문으로 바뀌고 답을 내면 리포트(`/report/<attemptId>`)로 이동 |
| 휴대폰 폭 | 같은 화면 | 폭 375 | 옆으로 밀리지 않음 (`self-shell-mobile`) |

## 명령
```powershell
npx playwright test --project=desktop-1440 e2e/self-exam.spec.ts e2e/self-shell-mobile.spec.ts e2e/toggle-layout.spec.ts --grep-invert @shot
npm run test:anti-cheating
```
- 실전(감독) 쪽은 `e2e/live-proctor.spec.ts`, `e2e/room-scan.spec.ts` 가 있고 개발 서버 전용 플러그인을 쓰므로 `E2E_PREVIEW=1` 없이 돌린다.
- 이 화면은 `self-exam.spec.ts` 안에서 자체 mock(`page.route`)을 쓴다. 새 시나리오는 그 파일의 헬퍼를 따라 더한다.
- 홈 화면 spec(`home-practice`)은 다른 spec 과 함께 돌리면 가끔 시간 초과가 나므로 따로 돌린다.
- 끝나면 `npm run build`.
