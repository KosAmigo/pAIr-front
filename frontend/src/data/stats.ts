// 역량 6개의 이름·배점·색 (백엔드 Rubric 의 item key 와 같다). 다른 모듈을 import 하지 않는다: node 단위 테스트(tests/*.mjs)에서도 불러 쓴다.
export type StatKey = 'usage' | 'control' | 'decomposition' | 'delegation' | 'delivery' | 'potential'

export const STATS: { key: StatKey; name: string; short: string; max: number; color: string; desc: string }[] = [
  {
    key: 'usage',
    name: 'AI 활용력',
    short: '활용',
    max: 20,
    color: 'var(--color-branch-2)',
    desc: '필요한 순간에 AI를 불러 맞는 질문을 던진다',
  },
  {
    key: 'control',
    name: 'AI 통제력',
    short: '통제',
    max: 15,
    color: 'var(--color-branch-3)',
    desc: 'AI의 답을 그대로 믿지 않고 확인한다',
  },
  {
    key: 'decomposition',
    name: '문제 분해력',
    short: '분해',
    max: 10,
    color: 'var(--color-branch-4)',
    desc: '큰 문제를 AI에게 맡길 단위로 나눈다',
  },
  { key: 'delegation', name: '위임 판단력', short: '위임', max: 10, color: 'var(--color-comp-7)', desc: '맡길 일과 직접 할 일을 가려낸다' },
  {
    key: 'delivery',
    name: 'AI 결과 도출력',
    short: '도출',
    max: 30,
    color: 'var(--color-branch-5)',
    desc: '끝내 돌아가는 결과물을 만들어 낸다',
  },
  {
    key: 'potential',
    name: '성과 잠재력',
    short: '잠재',
    max: 15,
    color: 'var(--color-comp-6)',
    desc: '다음에 더 잘할 수 있는 습관을 보인다',
  },
]
