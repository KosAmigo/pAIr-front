// 카메라 감독 동의 문구와 버전. 문구는 이 파일에서만 관리한다 (pAIr-docs/설계/카메라_감독_설계.md 동의 문구 절).
// 문구를 바꾸면 버전을 올린다. 백엔드는 버전을 그대로 저장만 한다 (proctor_consents.consent_version, 최대 20자).

/** 서버 추론 감독 회차의 동의 버전 */
export const CONSENT_VERSION = 'v3'

/** 국외 이전 고지의 업체·위치. RunPod 리전이 확정되면 REGION 만 고친다 (미확정 동안은 문구에 "확정 후 안내"로 남는다) */
export const VISION_VENDOR = 'RunPod'
export const VISION_REGION = '리전 확정 후 안내'

export const CAMERA_CONSENT_TITLE = '[필수] 카메라 감독 동의'

// 설계 §13 의 v3 문구와 같다. 항목마다 줄을 나눈다 (화면에서 줄바꿈 유지)
const SERVER_BODY = [
  '1. 무엇을 보내나. 시험 중 노트북 웹캠과 휴대폰 카메라의 사진(영상이 아닌 정지 사진)이 서버로 전송되어, AI가 부정행위 의심 상황(얼굴·시선·자세, 손의 위치, 책상 위 물체)을 분석합니다. 이용 목적은 부정행위 분석입니다.',
  `2. 국외 이전. 이 분석은 대한민국 밖에 있는 서버(업체: ${VISION_VENDOR}, 위치: ${VISION_REGION})에서 처리됩니다. 전송되는 정보는 웹캠·휴대폰 사진입니다.`,
  '3. 저장과 삭제. 노트북 웹캠과 휴대폰 카메라의 사진은 시험 중 초당 1장씩 저장되며, 시험 종료 3일 뒤 삭제됩니다. AI가 이상을 감지한 구간(감지 시점 앞 8초·뒤 4초의 웹캠·휴대폰 사진, 최대 24장)은 부정행위 검토 목적으로 별도 보관되어 기업 담당자에게 제공되며, 시험 종료 3일 뒤 삭제됩니다. 기업 담당자는 삭제 1일 전부터 3일씩 최대 2번 보관을 연장할 수 있어 최대 9일까지 보관될 수 있습니다.',
  '4. 누가 보나. 휴대폰 카메라의 실시간 영상은 화면에 표시되지 않으며(응시자에게도, 기업 담당자에게도) AI 분석에만 사용됩니다. 다만 AI가 이상을 감지한 구간과 AI 감독이 중단된 구간의 휴대폰 사진은 기업 담당자가 사진으로 검토할 수 있습니다. 그 밖의 시간대 사진은 기업 담당자가 열람하지 않으며 위 기간이 지나면 삭제됩니다.',
  '5. 판단은 사람이. AI의 분석 결과는 참고 자료일 뿐이며 부정행위 여부는 담당자가 사진을 직접 확인하여 판단합니다. 얼굴로 신원을 식별하지 않습니다.',
  '6. 서버 장애. 서버 장애 등으로 AI 분석이 중단되는 경우 시험은 계속 진행되며, 그 구간은 감독 중단으로 기록됩니다. 이 구간의 사진도 위와 같이 저장되며 담당자가 확인할 수 있습니다.',
].join('\n')

/** 서버 추론을 끈 회차(카메라 없이 브라우저 이벤트만 기록)의 동의 버전 */
export const CONSENT_VERSION_BROWSER = 'b1'
export const BROWSER_CONSENT_TITLE = '[필수] 브라우저 감독 동의'

const BROWSER_BODY = [
  '1. 무엇을 기록하나. 시험 중 다른 탭·창으로 이동, 창 전환, 전체 화면 해제, 마우스가 시험 화면 밖으로 나감, 외부 내용 붙여넣기의 종류와 시각만 기록합니다.',
  '2. 카메라는 쓰지 않습니다. 이 회차는 노트북 웹캠과 휴대폰 카메라를 사용하지 않으며 사진·영상을 수집하지 않습니다.',
  '3. 판단은 사람이. 기록은 참고 자료일 뿐이며 부정행위 여부는 담당자가 확인하여 판단합니다.',
].join('\n')

/** 감독을 끈 회차: 동의 문구가 없다 */
export const CONSENT_VERSION_NONE = 'none'

export type ConsentVersion = typeof CONSENT_VERSION | typeof CONSENT_VERSION_BROWSER | typeof CONSENT_VERSION_NONE

/** 회차가 요구하는 동의 버전. 백엔드 EntryInfo.consentVersionRequired 와 같은 규칙 (서버 추론 v3, 브라우저 이벤트만 b1, 감독 없음 none) */
export function consentVersionFor(serverMode: boolean, proctoring: boolean): ConsentVersion {
  if (serverMode) return CONSENT_VERSION
  return proctoring ? CONSENT_VERSION_BROWSER : CONSENT_VERSION_NONE
}

/** 이 회차에 보여 줄 감독 동의 (서버 추론 회차면 카메라 v3, 아니면 브라우저 이벤트만 b1) */
export function cameraConsent(serverMode: boolean): { version: ConsentVersion; title: string; body: string } {
  return serverMode
    ? { version: CONSENT_VERSION, title: CAMERA_CONSENT_TITLE, body: SERVER_BODY }
    : { version: CONSENT_VERSION_BROWSER, title: BROWSER_CONSENT_TITLE, body: BROWSER_BODY }
}
