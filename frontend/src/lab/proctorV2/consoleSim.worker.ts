// 가짜 회차를 메인 스레드 밖에서 돌리고, 250ms 마다 바뀐 응시자만 묶어서 보낸다.
import { EXAM_MS, TICK_MS, createWorld, tickWorld, viewOf, type CandidateView, type SimWorld } from './consoleSim.ts'

export type ToWorker =
  | { type: 'start'; n: number; seed: number; rate: number; speed: number }
  | { type: 'speed'; speed: number }
  | { type: 'pause'; paused: boolean }

export type FromWorker = {
  type: 'batch'
  t: number
  /** 보낸 시각 (performance.timeOrigin 기준 ms). 받는 쪽에서 화면 반영까지 걸린 시간을 잰다 */
  sentAt: number
  /** 이번 묶음 계산에 든 시간 (워커) */
  simMs: number
  patches: CandidateView[]
  ended: boolean
}

const BATCH_MS = 250
let world: SimWorld | null = null
let speed = 1
let paused = false
let carry = 0
let timer: ReturnType<typeof setInterval> | null = null

function now(): number {
  return performance.timeOrigin + performance.now()
}

function batch() {
  if (!world || paused || world.t >= EXAM_MS) return
  const started = performance.now()
  carry += (BATCH_MS * speed) / TICK_MS
  const changed = new Set<number>()
  for (; carry >= 1 && world.t < EXAM_MS; carry--) for (const id of tickWorld(world)) changed.add(id)
  const patches = [...changed].map((id) => viewOf(world as SimWorld, id))
  const msg: FromWorker = {
    type: 'batch',
    t: world.t,
    sentAt: now(),
    simMs: performance.now() - started,
    patches,
    ended: world.t >= EXAM_MS,
  }
  postMessage(msg)
}

onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data
  if (m.type === 'start') {
    world = createWorld(m.n, m.seed, m.rate)
    speed = m.speed
    paused = false
    carry = 0
    // 처음엔 전원을 보낸다 (이름표)
    postMessage({
      type: 'batch',
      t: 0,
      sentAt: now(),
      simMs: 0,
      patches: world.candidates.map((c) => viewOf(world as SimWorld, c.id)),
      ended: false,
    } satisfies FromWorker)
    timer ??= setInterval(batch, BATCH_MS)
  } else if (m.type === 'speed') speed = m.speed
  else paused = m.paused
}
