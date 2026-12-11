// 실행: node --experimental-strip-types --test src/lab/proctorV2/incidents.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, liveStatus, step, type IncidentState } from './incidents.ts'

const SPECS = [{ kind: 'no_face', label: '얼굴 없음', durationMs: 2000 }]

function run(onFrom: number, onTo: number, until: number, browserAt?: number): IncidentState {
  let s = initialState
  for (let t = 0; t <= until; t += 100) {
    const browser = t === browserAt ? [{ kind: 'paste', label: '붙여넣기' }] : []
    s = step(s, SPECS, { no_face: t >= onFrom && t < onTo }, browser, t)
  }
  return s
}

test('짧은 이상은 예고만 하고 기록하지 않는다', () => {
  const s = run(1000, 2200, 5000)
  assert.equal(s.incidents.length, 0)
  let mid = initialState
  for (let t = 1000; t <= 1800; t += 100) mid = step(mid, SPECS, { no_face: true }, [], t)
  assert.equal(liveStatus(mid, SPECS, 1800).level, 'nudge')
})

test('긴 이상은 쿨다운 반복 없이 사건 1건, 닫힐 때 길이를 적는다', () => {
  const s = run(1000, 13000, 20000)
  assert.equal(s.incidents.length, 1)
  assert.equal(s.incidents[0].startedAt, 1000)
  assert.equal(s.incidents[0].endedAt, 12900)
  assert.equal(s.sends, 2)
})

test('사건이 열린 동안의 브라우저 이벤트는 같은 에피소드, 멀리 떨어지면 새 에피소드', () => {
  const near = run(1000, 13000, 20000, 5000)
  assert.deepEqual(
    near.incidents.map((i) => i.episode),
    [1, 1],
  )
  const far = run(1000, 4000, 30000, 25000)
  assert.deepEqual(
    far.incidents.map((i) => i.episode),
    [1, 2],
  )
})

test('감독관 보드: 진행 중 → 판단 대기 많은 순 → 최근 순', async () => {
  const { rankBoard, shouldAlert, CANDIDATES } = await import('./supervisor.ts')
  const [a, b, c] = CANDIDATES
  const live = { id: 1, kind: 'no_face', label: '', source: 'CAM' as const, startedAt: 0, endedAt: null, episode: 1 }
  const order = rankBoard([
    { candidate: a, live: null, pending: 2, lastAt: 10 },
    { candidate: b, live, pending: 0, lastAt: 0 },
    { candidate: c, live: null, pending: 2, lastAt: 50 },
  ]).map((r) => r.candidate.id)
  assert.deepEqual(order, [b.id, c.id, a.id])
  assert.equal(shouldAlert([{ ...live, endedAt: 3000 }]), false)
  assert.equal(shouldAlert([{ ...live, endedAt: 31000 }]), true)
  assert.equal(
    shouldAlert([
      { ...live, endedAt: 3000 },
      { ...live, id: 2, source: 'BROWSER', endedAt: 1000 },
    ]),
    true,
  )
})
