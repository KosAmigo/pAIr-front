// 실행: node --experimental-strip-types --test src/lab/proctorV2/consoleSim.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, rankIds, tickWorld, viewOf, type CandidateView } from './consoleSim.ts'

test('같은 seed 면 같은 회차가 나온다', () => {
  const run = () => {
    const w = createWorld(200, 7)
    for (let i = 0; i < 1200; i++) tickWorld(w)
    return w.candidates.map((c) => c.state.incidents.length).join()
  }
  assert.equal(run(), run())
})

test('500명 2분(1200틱)을 워커 한 묶음 예산 안에서 돌린다', () => {
  const w = createWorld(500, 7)
  const started = performance.now()
  for (let i = 0; i < 1200; i++) tickWorld(w)
  const perTick = (performance.now() - started) / 1200
  assert.ok(perTick < 2, `틱당 ${perTick.toFixed(2)}ms`)
  assert.ok(w.candidates.some((c) => c.state.incidents.length > 0))
})

test('순위: 기록 중 → 판단 대기 많은 순 → 최근 순', () => {
  const v = (id: number, live: boolean, cams: number, lastAt: number): CandidateView => ({
    id,
    name: `${id}`,
    live: live ? { label: 'x', startedAt: 0 } : null,
    events: cams,
    lastAt,
    episodes: Array.from({ length: cams }, (_, i) => ({
      key: `${id}-${i}`,
      startedAt: 0,
      open: false,
      alerting: false,
      camera: true,
      items: [],
    })),
  })
  const judged = new Set(['3-0', '3-1'])
  assert.deepEqual(rankIds([v(1, false, 1, 5), v(2, true, 0, 0), v(3, false, 3, 9), v(4, false, 1, 8)], judged), [2, 3, 4, 1])
})

test('보기 객체: 진행 중 카메라 사건이 live 로 잡힌다', () => {
  const w = createWorld(300, 11, 20)
  let found: CandidateView | null = null
  for (let i = 0; i < 3000 && !found; i++) for (const id of tickWorld(w)) found ??= viewOf(w, id).live ? viewOf(w, id) : null
  assert.ok(found?.live)
  assert.ok(found.episodes.some((e) => e.open && e.camera))
})
