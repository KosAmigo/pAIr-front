import type { TourStep } from './CoachTour'

/** 시험 환경 안내 단계. 시험 화면에서는 각 영역을 비추고, 대기실처럼 그 영역이 없는 화면에서는 가운데 카드로 보인다 */
export function examGuideSteps(opts: { proctoring: boolean; camera: boolean; viaLink: boolean }): TourStep[] {
  const steps: TourStep[] = [
    { target: 'timer', title: '남은 시간', body: '화면 위에 남은 시간이 표시돼요. 종료 시각이 되면 작업한 내용이 자동으로 제출돼요.' },
    {
      target: 'rail',
      title: '과제와 파일',
      body: '왼쪽 막대에서 과제 설명·요구사항과 파일 목록을 열 수 있어요. 먼저 과제를 꼼꼼히 읽어 보세요.',
    },
    {
      target: 'editor',
      title: '작업 영역',
      body: '파일을 열어 코드나 문서를 직접 작성해요. 개발 과제는 실행 버튼으로 빌드와 테스트를 돌려 결과를 볼 수 있어요.',
    },
    { target: 'chat', title: 'AI와 함께 풀기', body: '오른쪽 AI에게 질문하며 풀 수 있어요. AI와 나눈 대화는 기록돼 평가에 참고돼요.' },
    {
      target: 'submit',
      title: '제출하기',
      body: '다 풀면 제출을 누르세요. 제출하면 파일과 AI 대화가 잠기고, 이어서 후속 질문 3개에 답해요.',
    },
  ]
  if (opts.camera) {
    steps.push({
      target: 'camera',
      title: '카메라 감독',
      body: '시험 내내 노트북 카메라로 얼굴과 자세를 확인해요. 얼굴이 화면에서 벗어나거나, 여러 사람이 보이거나, 고개를 돌리거나, 시선이 5초 넘게 화면 밖을 향하면 기록돼요. 카메라를 가리지 말고 화면 정면을 봐 주세요. 영상은 저장하지 않고, 이상이 감지된 순간의 사진만 감독 기록에 남아요. 기록만으로 부정행위가 확정되지는 않아요. 이 패널은 접힌 채로 시작해요. 접힌 패널의 숫자가 늘어나면 패널을 펼쳐 경고 내용을 확인하고, 기준 자세로 고쳐 앉아 주세요.',
    })
  }
  const rules = opts.proctoring
    ? '전체 화면을 유지해 주세요. 다른 창이나 탭으로 이동하거나 창 전환 키(Alt+Tab, Win 키)를 누르면 기록돼요. 외부에서 복사한 내용을 붙여 넣는 것도 기록돼요. 기록만으로 부정행위가 확정되지는 않아요. '
    : ''
  // 재입장 안내는 입장 링크로 들어온 실전 응시에만 해당한다. 자가진단은 링크로 들어오지 않는다
  const reentry = opts.viaLink
    ? '창이 닫히거나 연결이 끊겨도 5분 안에는 같은 링크로 다시 들어올 수 있어요. 5분이 지나면 링크가 만료되고, 끊긴 기록은 감독 기록에 남아요.'
    : ''
  const body = `${rules}${reentry}`.trim()
  if (body) steps.push({ title: '시험 중 지켜 주세요', body })
  return steps
}
