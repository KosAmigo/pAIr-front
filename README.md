# pAIr-front

<a href="https://github.com/KosAmigo"><img src="https://raw.githubusercontent.com/KosAmigo/.github/main/profile/buttons/home.svg" alt="프로젝트 소개"></a>
<a href="https://kosamigo.github.io/.github/"><img src="https://raw.githubusercontent.com/KosAmigo/.github/main/profile/buttons/preview.svg" alt="서버 없이 보기"></a>

pAIr는 AI와 함께 일하는 능력을 과제로 재는 진단 플랫폼입니다. 이 저장소는 웹 화면(React, TypeScript, Vite)입니다. 응시자는 편집기와 AI 채팅이 붙은 응시 화면에서 과제를 풀고, 리포트와 복기 트리로 결과를 봅니다. 기업은 콘솔에서 실전 시험을 열고 카메라 감독 기록을 확인합니다.

| 저장소 | 역할 |
| --- | --- |
| [pAIr-back](https://github.com/KosAmigo/pAIr-back) | API 서버 (Spring Boot) |
| [pAIr-vision](https://github.com/KosAmigo/pAIr-vision) | 카메라 감독 GPU 추론 서버 |
| [pAIr-docs](https://github.com/KosAmigo/pAIr-docs) | 서비스 소개, 아키텍처, API, 운영 문서 |

## 주요 화면

| 화면 | 경로 | 내용 |
| --- | --- | --- |
| 자가진단 | `/tasks`, `/exam/new`, `/exam/:sessionId` | 과제 목록과 선택, 편집기, 실행, AI 채팅, 제출 |
| 응시 화면 | `/exam/:sessionId` | 파일 트리, 코드 편집(CodeMirror), 출력 비교, AI 채팅(첨부, 수정 제안 적용), 자동 저장 |
| 리포트 | `/report/:attemptId`, `/reports` | 역량 점수, 근거 대화 인용, 코칭, 티어와 MMR 변화 |
| 복기 트리 | `/review`, `/replay/:attemptId` | 질문마다 저장된 지점에서 갈라 다시 풀고 두 풀이를 비교 |
| 대시보드, 랭킹 | `/dashboard`, `/ranking` | 내 역량 추이, 시즌과 과제별 순위 |
| 크레딧 | `/credits` | 충전과 환불 (토스 테스트 결제) |
| 실전 입장 | `/entry`, `/exam/:sessionId` | 메일 링크로 입장, 동의, 환경 점검, 대기실, 동시 시작, 제출 완료 화면 |
| 카메라 감독 | `src/proctor/`, `/proctor/phone` | 웹캠 감독, 휴대폰 보조 캠 |
| 기업 콘솔 | `/console/sessions`, `/console/sessions/:sessionId` | 회차 만들기, 대상자 등록, 결과와 응시별 상세, 감독 기록, 구성원 관리 |
| 관리자 | `/console/tasks`, `/console/companies`, `/console/users`, `/console/stats`, `/console/vision-server`, `/grader` | AI 과제 생성과 검수, 기업과 사용자, 통계, 추론 서버 켜기와 끄기, 채점 실험 |

권한은 `RequireAuth`로 나뉩니다. 자가진단과 크레딧은 일반 회원과 관리자, 콘솔은 관리자, 기업 담당자, 감독관, 과제 관리와 통계는 관리자만 들어갑니다. 라우터는 [App.tsx](frontend/src/App.tsx)에 있습니다.

## 기술 스택

| 구분 | 사용 |
| --- | --- |
| 화면 | React 19, TypeScript, React Router 7 |
| 빌드, 스타일 | Vite, Tailwind CSS 4 |
| 서버 데이터 | TanStack React Query 5 |
| 공유 상태 | Zustand |
| 편집기 | CodeMirror 6 (Java, Python, C++, Markdown) |
| 감독 | MediaPipe Tasks Vision, 브라우저 이벤트 감독(`src/anti-cheating`) |
| 그래픽, 모션 | three, GSAP, motion, Lenis |
| 기타 | react-markdown, qrcode, lucide-react |
| 검사 | oxlint, 규칙 검사(`tools/check-rules.mjs`), Playwright, `node --test` |

## 폴더 구조

```
frontend/
  src/
    pages/          화면 (홈, 로그인, 리포트, 랭킹 등)
    components/     공용 컴포넌트 (대시보드, 리포트, 복기, 콘솔 셸 등)
    exam/           응시 화면 (컴포넌트, 훅)
    proctor/        실전 시험 카메라 감독
    anti-cheating/  브라우저 이벤트 감독
    data/           쿼리 옵션, 쿼리 키, 공유 store
    auth/           로그인 상태, 권한 검사
    company/        기업 계정 API와 정책
    lib/            순수 계산 (복기 트리, 저장 재시도, 점수 단계 등)
    api.ts          백엔드 API 호출
  server/           개발 서버 플러그인 (휴대폰 캠 릴레이)
  tests/            node --test 로 도는 테스트
  e2e/              Playwright 화면 검사
  tools/            규칙 검사 스크립트
scripts/            dev-all (백엔드와 프런트 한 번에 실행)
docs/               목업 (실기기 시험 점검은 pAIr-docs 운영 런북)
screenshots/        화면 캡처
```

## 상태 관리

- 서버 데이터는 React Query로 조회합니다. `useEffect`에서 API를 불러 `useState`에 담지 않습니다.
- 쿼리 키는 `src/data/queryKeys.ts`에 두고, 쿼리 옵션은 `src/data/`에 둡니다. 화면은 `useQuery`만 부릅니다.
- 여러 화면이 같이 쓰는 값은 Zustand store(`src/data/credits.ts`), 로그인은 Context(`AuthProvider`), 한 화면 안의 값은 `useState`입니다.
- 규칙 원본은 [CLAUDE.md](CLAUDE.md)입니다. `npm run lint`가 위반을 막습니다.

## 빠른 시작

Node.js와 실행 중인 백엔드(`localhost:8180`)가 필요합니다. `/api` 요청은 Vite가 백엔드로 넘깁니다.

```bash
cd frontend
npm ci
npm run dev:local        # 이 PC만 http://localhost:5173
```

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 같은 와이파이의 휴대폰과 팀원 접속까지 (자체 서명 HTTPS) |
| `npm run dev:local` | 이 PC만 (http) |
| `npm run dev:all` | 백엔드와 프런트를 한 터미널에서 같이 실행 (`pAIr-back`이 이 저장소 옆에 있어야 함) |
| `node scripts/dev-all.mjs` | 위와 같음. 이 저장소 루트에서 실행 |
| `npm run build` | 타입 검사와 빌드 |
| `npm run preview` | 빌드 결과 미리 보기 |

백엔드 설치와 실행은 [실행과_운영.md](https://github.com/KosAmigo/pAIr-docs/blob/main/실행과_운영.md)를 봅니다.

## 테스트

`frontend/`에서 실행합니다.

| 명령 | 내용 |
| --- | --- |
| `npm run build` | 타입 검사와 빌드. 작업을 끝내기 전에 돌립니다 |
| `npm run lint` | oxlint와 규칙 검사. CI에서도 돕니다 |
| `npm run e2e` | Playwright 화면 동작 검사 |
| `npm run e2e:core` | 핵심 흐름 검사 |
| `npm run shots` | 화면 캡처를 `frontend/.shots/`에 저장 (git에 올리지 않음) |
| `npm run test:review`, `test:proctor` 등 | 영역별 `node --test` 단위 테스트. 전체 목록은 `package.json`의 `test:*` |

## 환경 변수

이름만 적습니다. 값은 `.env` 파일에 두고 올리지 않습니다.

| 이름 | 용도 |
| --- | --- |
| `VITE_TOSS_CLIENT_KEY` | 토스 결제 테스트 클라이언트 키 |
| `VITE_ALLOW_CHECK_SKIP` | `true`로 빌드하면 환경 점검 건너뛰기를 켠다. 개발 서버(`npm run dev`)에서는 없어도 켜져 있다. 운영 빌드에는 넣지 않는다 |
| `VITE_PHONE_CAM_ENABLED` | `true`로 개발 서버를 띄우면 휴대폰 보조 캠을 쓴다. 기본은 꺼짐이다 |
| `VITE_SHOW_CERT_NOTICE` | 자체 서명 인증서 안내 표시 |
| `VITE_SERVER_VISION_ENABLED` | 서버 추론 감독 사용 |
| `PAIR_RELAY` | 개발 서버 전용. `backend`면 백엔드 릴레이를 사용 |

## 개발 전용 기능

운영 화면에는 나오지 않고, 시험 감독 화면을 카메라 없이 확인하거나 따로 시험해 볼 때 씁니다.

| 기능 | 켜지는 조건 | 내용 |
| --- | --- | --- |
| 점검 건너뛰기 | 개발 서버이거나 `VITE_ALLOW_CHECK_SKIP=true`로 빌드 | 환경 점검 화면에 건너뛰기 버튼이 보인다. 건너뛴 응시에서는 카메라 감독 패널과 카메라 연결 오류 창을 띄우지 않는다. 표시는 그 탭의 `sessionStorage`에만 남는다 (`src/proctor/testSkip.ts`) |
| 휴대폰 보조 캠 | `VITE_PHONE_CAM_ENABLED=true`로 개발 서버를 띄웠을 때 | 기본은 꺼져 있다. 켜면 휴대폰 캠이 입장 조건과 환경 점검 항목에 들어간다 (`src/proctor/features.ts`) |

## 화면 규칙

색, 글꼴, 간격 같은 화면 규칙은 [DESIGN.md](DESIGN.md)를 따릅니다.

## 더 보기

[pAIr-docs](https://github.com/KosAmigo/pAIr-docs)에 자세한 문서가 있습니다.

| 문서 | 내용 |
| --- | --- |
| [서비스_소개.md](https://github.com/KosAmigo/pAIr-docs/blob/main/서비스_소개.md) | 사용자, 과제, 자가진단과 실전 시험 흐름 |
| [아키텍처.md](https://github.com/KosAmigo/pAIr-docs/blob/main/아키텍처.md) | 전체 구성과 프런트 구조 |
| [API.md](https://github.com/KosAmigo/pAIr-docs/blob/main/API.md) | 백엔드 API |
| [실행과_운영.md](https://github.com/KosAmigo/pAIr-docs/blob/main/실행과_운영.md) | 실행, 배포, 운영 |
| [설계/화면설계서](https://github.com/KosAmigo/pAIr-docs/tree/main/설계/화면설계서) | 화면 24개 캡처와 번호별 설명 |
