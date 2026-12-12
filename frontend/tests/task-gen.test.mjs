import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { ApiError } from '../src/api.ts'
import {
  jobView,
  GEN_DISABLED_MESSAGE,
  isGenDisabled,
  taskGenApi,
  pollJob,
  stepStates,
  startErrorMessage,
  validateForm,
  allChecksOk,
  checkState,
  countChecks,
  stepFraction,
  jobFill,
} from '../src/data/taskGen.ts'

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
})

const job = (o) => ({ status: 'RUNNING', step: '생성 중', taskCode: null, checks: [], error: null, ...o })
const REQ = { track: 'DEV', topic: '쿠폰', trap: '중복', usage: 'SELF', minutes: 40 }

test('start posts the form and maps 429/403/400 to easy sentences', async () => {
  globalThis.fetch = async (url, o) => {
    assert.equal(url, '/api/admin/task-gen')
    assert.equal(o.method, 'POST')
    assert.deepEqual(JSON.parse(o.body), REQ)
    return Response.json({ message: 'x' }, { status: 429 })
  }
  await assert.rejects(taskGenApi.start(REQ), (e) => /다른 과제를 만드는 중/.test(startErrorMessage(e)))
  globalThis.fetch = async () => Response.json({ message: 'x' }, { status: 403 })
  await assert.rejects(taskGenApi.start(REQ), (e) => /관리자만/.test(startErrorMessage(e)))
  globalThis.fetch = async () => Response.json({ message: '주제가 비었어요' }, { status: 400 })
  await assert.rejects(taskGenApi.start(REQ), (e) => /주제가 비었어요/.test(startErrorMessage(e)))
})

test('pollJob reports every state and stops on DONE', async () => {
  const seq = [
    job(),
    job({ step: '확인 중' }),
    job({ status: 'DONE', step: '저장 중', taskCode: 'T-1', checks: [{ name: 'a', ok: true, detail: '' }] }),
  ]
  const seen = []
  const done = await pollJob('j', (j) => seen.push(j.step), {
    signal: new AbortController().signal,
    intervalMs: 1,
    fetchJob: async () => seq.shift(),
  })
  assert.deepEqual(seen, ['생성 중', '확인 중', '저장 중'])
  assert.equal(done.taskCode, 'T-1')
  assert.equal(allChecksOk(done), true)
})

test('checkState: ok 는 통과, level=warn 은 경고, level 없음/fail 은 실패', () => {
  assert.equal(checkState({ ok: true }), 'pass')
  assert.equal(checkState({ ok: true, level: 'warn' }), 'pass')
  assert.equal(checkState({ ok: false, level: 'warn' }), 'warn')
  assert.equal(checkState({ ok: false, level: 'fail' }), 'fail')
  assert.equal(checkState({ ok: false }), 'fail')
})

test('경고는 실패로 세지 않고 allChecksOk 도 막지 않는다', () => {
  const c = (ok, level) => ({ name: 'n', ok, detail: '', level })
  assert.deepEqual(countChecks([c(true), c(false, 'warn'), c(false)]), { pass: 1, warn: 1, fail: 1 })
  assert.equal(allChecksOk({ checks: [c(true), c(false, 'warn')] }), true)
  assert.equal(allChecksOk({ checks: [c(true), c(false, 'warn'), c(false)] }), false)
  assert.equal(allChecksOk({ checks: [c(false)] }), false) // level 없음 = fail
})

test('pollJob stops when aborted and survives one failed lookup', async () => {
  const ac = new AbortController()
  let n = 0
  const p = pollJob('j', () => ac.abort(), {
    signal: ac.signal,
    intervalMs: 1,
    fetchJob: async () => {
      n++
      if (n === 1) throw new Error('net')
      return job()
    },
  })
  await assert.rejects(p, { name: 'AbortError' })
  assert.equal(n, 2)
})

test('pollJob gives up after repeated failures', async () => {
  await assert.rejects(
    pollJob('j', () => {}, {
      signal: new AbortController().signal,
      intervalMs: 1,
      maxErrors: 2,
      fetchJob: async () => {
        throw new Error('down')
      },
    }),
    /down/,
  )
})

test('pollJob 은 maxErrors 가 무한이면 조회가 여러 번 끊겨도 포기하지 않고 onError 로 알린다', async () => {
  let n = 0
  const errs = []
  const end = await pollJob('j', () => {}, {
    signal: new AbortController().signal,
    intervalMs: 1,
    maxErrors: Infinity,
    onError: (_e, count) => errs.push(count),
    fetchJob: async () => {
      n++
      if (n <= 5) throw new Error('net')
      return job({ status: 'DONE' })
    },
  })
  assert.equal(end.status, 'DONE')
  assert.deepEqual(errs, [1, 2, 3, 4, 5])
})

test('pollJob 은 404 면 바로 던진다', async () => {
  const e = new ApiError('없음')
  e.status = 404
  await assert.rejects(
    pollJob('j', () => {}, {
      signal: new AbortController().signal,
      intervalMs: 1,
      maxErrors: Infinity,
      fetchJob: async () => {
        throw e
      },
    }),
    /없음/,
  )
})

test('stepStates hides the retry step unless it happened', () => {
  assert.deepEqual(
    stepStates('확인 중', false).map((s) => s.step),
    ['생성 중', '확인 중', '저장 중'],
  )
  assert.deepEqual(
    stepStates('확인 중', false).map((s) => s.state),
    ['done', 'active', 'todo'],
  )
  assert.deepEqual(
    stepStates('저장 중', true).map((s) => s.state),
    ['done', 'done', 'done', 'active'],
  )
})

test('validateForm allows 비개발 and blocks empty fields', () => {
  assert.deepEqual(Object.keys(validateForm({ ...REQ })), [])
  assert.deepEqual(Object.keys(validateForm({ ...REQ, track: 'BIZ' })), [])
  assert.deepEqual(Object.keys(validateForm({ ...REQ, topic: '', trap: ' ' })).sort(), ['topic', 'trap'])
})

// ── AI 추천 (2026-11-23 새 API) ──
import {
  suggestRequest,
  applySuggestion,
  overwriteConflicts,
  nextExclude,
  suggestErrorMessage,
  progressOf,
  stepNarration,
  buildGenRequest,
  pickedCompetencies,
  GEN_MINUTES,
  recordSuggestions,
  pickSuggestion,
  acceptTopicCheck,
  needsTopicCheck,
  visibleSuggestions,
  isAgain,
  excludeFor,
  topicCheckText,
} from '../src/data/taskGen.ts'

const sug = (n, o = {}) => ({
  situation: `상황${n}`,
  trap: `함정${n}`,
  trapType: '경계값',
  competencies: ['control'],
  why: '흔한 실수',
  ...o,
})
const SUG = sug(1, { situation: '재고 차감 동시성', trap: '락 없이 읽고 쓰면 재고가 음수' })
const res = (ns, topicCheck = null) => ({ topicCheck, suggestions: ns.map((n) => sug(n)) })

test('suggest posts track, optional topic and exclude (no jobRole/difficulty)', async () => {
  assert.deepEqual(suggestRequest({ track: 'BIZ', topic: ' ' }), { track: 'BIZ' })
  assert.deepEqual(suggestRequest({ track: 'DEV', topic: ' 쿠폰 ' }, ['a']), { track: 'DEV', topic: '쿠폰', exclude: ['a'] })
  globalThis.fetch = async (url, o) => {
    assert.equal(url, '/api/admin/task-gen/suggestions')
    assert.equal(o.method, 'POST')
    assert.deepEqual(JSON.parse(o.body), { track: 'DEV', exclude: ['x'] })
    return Response.json(res([1, 2, 3]))
  }
  const r = await taskGenApi.suggest({ track: 'DEV', exclude: ['x'] })
  assert.equal(r.suggestions.length, 3)
  assert.equal(r.topicCheck, null)
})

test('suggest errors 429/503/404 become plain sentences', async () => {
  for (const [status, re] of [
    [429, /1분에 10번/],
    [503, /추천을 만들지 못했어요/],
    [404, /아직 서버에 없어요/],
    [403, /관리자만/],
  ]) {
    globalThis.fetch = async () => Response.json({ message: 'x' }, { status })
    await assert.rejects(taskGenApi.suggest({ track: 'DEV' }), (e) => re.test(suggestErrorMessage(e)))
  }
})

test('generation request has no jobRole/difficulty and minutes is 20, 40 or 60', async () => {
  assert.deepEqual(GEN_MINUTES, [20, 40, 60])
  for (const m of GEN_MINUTES) {
    const body = buildGenRequest({
      track: 'BIZ',
      topic: ' 요금제 ',
      trap: ' 중복 ',
      usage: 'LIVE',
      minutes: m,
      jobRole: '무시',
      difficulty: '어려움',
    })
    assert.deepEqual(body, { track: 'BIZ', topic: '요금제', trap: '중복', usage: 'LIVE', minutes: m })
    assert.equal('jobRole' in body || 'difficulty' in body, false)
    globalThis.fetch = async (url, o) => {
      const sent = JSON.parse(o.body)
      assert.deepEqual(Object.keys(sent).sort(), ['minutes', 'topic', 'track', 'trap', 'usage'])
      assert.equal(sent.minutes, m)
      return Response.json({ jobId: 'j' })
    }
    assert.equal((await taskGenApi.start(body)).jobId, 'j')
  }
})

test('applySuggestion fills topic(=situation) and trap and keeps the rest', () => {
  const f = { ...REQ, topic: '', trap: '', usage: 'LIVE', minutes: 20 }
  assert.deepEqual(applySuggestion(f, SUG), { ...f, topic: '재고 차감 동시성', trap: '락 없이 읽고 쓰면 재고가 음수' })
})

test('overwriteConflicts only lists fields the user typed differently', () => {
  assert.deepEqual(overwriteConflicts({ topic: '', trap: '' }, SUG), [])
  assert.deepEqual(overwriteConflicts({ topic: '내 주제', trap: '  ' }, SUG), ['topic'])
  assert.deepEqual(overwriteConflicts({ topic: SUG.situation, trap: 'x' }, SUG), ['trap'])
})

test('nextExclude stacks earlier situations without duplicates and keeps the latest', () => {
  assert.deepEqual(nextExclude([], [{ situation: 'a' }, { situation: 'b' }]), ['a', 'b'])
  assert.deepEqual(nextExclude(['a', 'b'], [{ situation: 'b' }, { situation: ' c ' }]), ['a', 'b', 'c'])
  assert.deepEqual(nextExclude(['a', 'b', 'c'], [{ situation: 'd' }], 2), ['c', 'd'])
})

test('suggestions are kept per track: switching track and back keeps list and picked card', () => {
  let st = {}
  st = recordSuggestions(st, 'DEV', '', res([1, 2, 3]))
  st = pickSuggestion(st, 'DEV', '상황2')
  st = recordSuggestions(st, 'BIZ', '', res([4, 5, 6]))
  assert.deepEqual(
    st.DEV.items.map((s) => s.situation),
    ['상황1', '상황2', '상황3'],
  )
  assert.equal(st.DEV.picked, '상황2')
  assert.deepEqual(
    st.BIZ.items.map((s) => s.situation),
    ['상황4', '상황5', '상황6'],
  )
  assert.equal(st.BIZ.picked, null)
  assert.equal(visibleSuggestions(st.DEV).length, 3)
  assert.equal(visibleSuggestions(undefined), null)
})

test('"다시 추천" keeps excluding earlier situations of that track; a new topic starts a fresh list', () => {
  let st = recordSuggestions({}, 'DEV', '쿠폰', res([1, 2, 3]))
  assert.equal(isAgain(st.DEV, '쿠폰'), true)
  assert.deepEqual(excludeFor(st.DEV, ' 쿠폰 '), ['상황1', '상황2', '상황3'])
  st = recordSuggestions(st, 'DEV', '쿠폰', res([4, 5, 6]))
  assert.deepEqual(st.DEV.exclude, ['상황1', '상황2', '상황3', '상황4', '상황5', '상황6'])
  assert.equal(isAgain(st.DEV, '환불'), false)
  assert.deepEqual(excludeFor(st.DEV, '환불'), [])
  st = recordSuggestions(st, 'DEV', '환불', res([7, 8, 9]))
  assert.deepEqual(
    st.DEV.items.map((s) => s.situation),
    ['상황7', '상황8', '상황9'],
  )
  assert.deepEqual(st.DEV.exclude, ['상황7', '상황8', '상황9'])
  assert.equal(st.BIZ, undefined)
})

test('topicCheck: ok=false hides the cards until "이대로 보기"; ok=true or null shows them at once', () => {
  const bad = { ok: false, understood: '쿠폰 할인 계산', message: '조금 달라 보여요.' }
  let st = recordSuggestions({}, 'DEV', '쿠뽕', res([1, 2, 3], bad))
  assert.equal(needsTopicCheck(st.DEV), true)
  assert.equal(visibleSuggestions(st.DEV), null)
  assert.equal(topicCheckText('쿠뽕', bad), "'쿠뽕'를 '쿠폰 할인 계산'(으)로 이해했어요. 조금 달라 보여요. 이대로 볼까요?")
  st = acceptTopicCheck(st, 'DEV')
  assert.equal(needsTopicCheck(st.DEV), false)
  assert.equal(visibleSuggestions(st.DEV).length, 3)
  const good = recordSuggestions({}, 'BIZ', '요금제', res([1, 2, 3], { ok: true, understood: '요금제' }))
  assert.equal(needsTopicCheck(good.BIZ), false)
  assert.equal(visibleSuggestions(good.BIZ).length, 3)
  assert.equal(needsTopicCheck(recordSuggestions({}, 'BIZ', '', res([1], null)).BIZ), false)
  assert.equal(topicCheckText('a', { ok: false, understood: 'b' }), "'a'를 'b'(으)로 이해했어요. 이대로 볼까요?")
})

test('progressOf grows within a step, never goes back across steps, stays below 1', () => {
  const a = progressOf('생성 중', false, 0)
  const b = progressOf('생성 중', false, 20)
  const c = progressOf('확인 중', false, 0)
  const d = progressOf('저장 중', false, 999)
  assert.equal(a, 0)
  assert.ok(b > a && b < c, `${b} < ${c}`)
  assert.ok(d < 1 && d > c)
  assert.ok(progressOf('다시 생성 중', true, 0) > progressOf('확인 중', true, 0))
  assert.match(stepNarration('확인 중', 'DEV'), /테스트/)
  assert.match(stepNarration('저장 중', 'BIZ'), /PDF/)
})

test('start 409 from a server with generation off shows the easy sentence, config reads enabled', async () => {
  globalThis.fetch = async () =>
    Response.json({ message: '이 서버에서는 과제를 생성하지 않아요. 개발용 서버에서 생성하세요' }, { status: 409 })
  await assert.rejects(
    taskGenApi.start(REQ),
    (e) => isGenDisabled(e) && startErrorMessage(e) === GEN_DISABLED_MESSAGE && !startErrorMessage(e).includes('·'),
  )
  globalThis.fetch = async (url) => {
    assert.equal(url, '/api/admin/task-gen/config')
    return Response.json({ enabled: false })
  }
  assert.deepEqual(await taskGenApi.config(), { enabled: false })
})

test('queued job shows the waiting reason as sub text', () => {
  const base = { jobId: 'j', status: 'QUEUED', step: null, taskCode: null, checks: [], error: null, queuePosition: 2 }
  assert.equal(jobView({ ...base, waitingReason: '실전 회차 진행 중이라 끝나면 시작해요' }).sub, '실전 회차 진행 중이라 끝나면 시작해요')
  assert.equal(jobView(base).sub, null)
  assert.equal(jobView(base).label, '대기 2번째')
})

test('start error about shared DB + local storage is explained', async () => {
  globalThis.fetch = async () => Response.json({ message: '공용 DB에 연결돼 있어 PDF를 이 PC에만 저장할 수 없습니다.' }, { status: 500 })
  await assert.rejects(
    taskGenApi.start(REQ),
    (e) => /local 저장소/.test(startErrorMessage(e)) && /PAIR_TASKFILE_STORAGE=s3/.test(startErrorMessage(e)),
  )
})

test('validateForm no longer checks the track (DEV is the default)', () => {
  assert.deepEqual(Object.keys(validateForm({ ...REQ, track: null })), [])
})

test('competencies are sent only when a picked card is left unchanged', () => {
  const f = { track: 'DEV', topic: '상황1', trap: '함정1', usage: 'SELF', minutes: 20 }
  let st = recordSuggestions({}, 'DEV', '', { topicCheck: null, suggestions: [sug(1, { competencies: ['control', 'usage'] })] })
  assert.equal(pickedCompetencies(f, st.DEV), undefined) // 고르기 전
  st = pickSuggestion(st, 'DEV', '상황1')
  assert.deepEqual(pickedCompetencies(f, st.DEV), ['control', 'usage'])
  assert.deepEqual(buildGenRequest(f, ['control']).competencies, ['control'])
  assert.equal('competencies' in buildGenRequest(f), false)
  assert.equal(pickedCompetencies({ ...f, trap: '직접 고침' }, st.DEV), undefined)
})

// ── 백엔드 단계 글 → 화면 4단계 ──
import { toGenStep, genDetail, stepPlanOf } from '../src/data/taskGen.ts'

test('toGenStep maps every backend step text to the 4 screen steps', () => {
  const build = [
    '대기 중',
    '생성 중',
    '설계도 작성 중',
    '글 작성 중',
    '시작 코드 작성 중',
    '문항 글 작성 중',
    '정답 쪽 작성 중',
    '관련 적은 자료 작성 중',
  ]
  for (const raw of build) {
    assert.equal(toGenStep(raw, false), '생성 중', raw)
    assert.equal(toGenStep(raw, true), '다시 생성 중', raw)
  }
  assert.equal(toGenStep('확인 중', false), '확인 중')
  assert.equal(toGenStep('품질 게이트 검사 중', true), '확인 중')
  assert.equal(toGenStep('관문 검사 중', true), '확인 중') // 이미 저장된 옛 이름
  assert.equal(toGenStep('다시 생성 중', false), '다시 생성 중')
  assert.equal(toGenStep('저장 중', true), '저장 중')
  assert.equal(toGenStep('완료', false), '저장 중')
})

test('toGenStep keeps the previous step for unknown text and null', () => {
  assert.equal(toGenStep('처음 보는 글', false, '확인 중'), '확인 중')
  assert.equal(toGenStep(null, false, '저장 중'), '저장 중')
  assert.equal(toGenStep('처음 보는 글', false), '생성 중')
  assert.equal(toGenStep(null, true), '생성 중')
})

test('genDetail turns internal words into plain Korean', () => {
  assert.equal(genDetail('설계도 작성 중', 'DEV'), '설계도 작성 중')
  assert.equal(genDetail('관련 적은 자료 작성 중', 'BIZ'), '함께 둘 업무 자료 작성 중')
  assert.equal(genDetail('품질 게이트 검사 중', 'DEV'), '품질 검사 중')
  assert.equal(genDetail('관문 검사 중', 'DEV'), '품질 검사 중') // 이미 저장된 옛 이름
  assert.equal(genDetail('정답 쪽 작성 중', 'DEV'), '정답과 숨은 테스트 작성 중')
  assert.equal(genDetail('정답 쪽 작성 중', 'BIZ'), '정답 작성 중')
  assert.equal(genDetail('완료', 'DEV'), null)
  assert.equal(genDetail(null, 'DEV'), null)
})

import { advanceProgress } from '../src/data/taskGen.ts'

test('progress never goes backwards, even when the retry step lengthens the total', () => {
  let p = 0
  let prev = 0
  const timeline = []
  // 생성 → 확인 → (다시 생성이 끼어듦) → 확인 → 저장, 단계가 바뀔 때마다 단계 경과 시간은 0 부터
  const seq = [
    ['생성 중', false, 40],
    ['확인 중', false, 20],
    ['다시 생성 중', true, 40],
    ['확인 중', true, 20],
    ['저장 중', true, 10],
  ]
  for (const [step, retried, secs] of seq) for (let t = 0; t <= secs; t += 0.5) timeline.push(progressOf(step, retried, t))
  for (const v of timeline) {
    p = advanceProgress(p, v)
    assert.ok(p >= prev)
    assert.ok(p <= 0.97)
    prev = p
  }
  assert.equal(advanceProgress(0.5, 0.3), 0.5)
})

test('progress fill follows the pipeline order, keeps the fill while waiting, and never goes backwards', () => {
  const order = [
    '대기 중',
    '설계도 작성 중',
    '글 작성 중',
    '시작 코드 작성 중',
    '관련 적은 자료 작성 중',
    '문항 글 작성 중',
    '정답 쪽 작성 중',
    '품질 게이트 검사 중',
    '저장 중',
    '완료',
  ]
  const f = order.map((s) => stepFraction(s))
  assert.ok(f.every((n) => n !== null && n >= 0 && n <= 1))
  for (let i = 1; i < f.length; i++) assert.ok(f[i] > f[i - 1], `${order[i]} should be past ${order[i - 1]}`)
  assert.equal(stepFraction(null), null)
  assert.equal(stepFraction('모르는 단계'), null)
  // 결과 대기 중에는 새 단계 글이 없다(null): 채움 유지
  assert.equal(jobFill(null, 0.55), 0.55)
  assert.equal(jobFill('모르는 단계', 0.55), 0.55)
  // 다시 생성하며 앞 단계 글이 또 와도 뒤로 안 간다
  assert.equal(jobFill('설계도 작성 중', jobFill('품질 게이트 검사 중', 0)), stepFraction('품질 게이트 검사 중'))
  assert.equal(stepFraction('관문 검사 중'), stepFraction('품질 게이트 검사 중')) // 이미 저장된 옛 이름
  assert.ok(jobFill('정답 쪽 작성 중', 0) > jobFill('설계도 작성 중', 0))
})

const DEV = [
  ['BLUEPRINT', '설계도', 'BUILD'],
  ['WRITING', '글', 'BUILD'],
  ['CODE', '시작 코드', 'BUILD'],
  ['ANSWER', '정답', 'BUILD'],
  ['FILLER', '자료', 'BUILD'],
  ['CODE_CHECK', '코드 검사', 'CHECK'],
  ['GATE', '품질 게이트', 'CHECK'],
  ['SOLO', '풀이', 'CHECK'],
  ['TRANSLATE', '언어판', 'CHECK'],
  ['SAVE', '저장', 'SAVE'],
].map(([key, name, group]) => ({ key, name, group }))
const BIZ = DEV.filter((s) => s.key !== 'CODE' && s.key !== 'TRANSLATE')

test('stepPlanOf: 개발 10단계에서 지금 위치와 글자', () => {
  const p = stepPlanOf({ stepKey: 'CODE', steps: DEV })
  assert.equal(p.total, 10)
  assert.equal(p.done, 2)
  assert.equal(p.label, '생성 3/5 시작 코드')
  assert.deepEqual(p.steps.map((s) => s.state).slice(0, 4), ['done', 'done', 'active', 'todo'])
})

test('stepPlanOf: 비개발 9단계, 확인 묶음 안의 위치', () => {
  const p = stepPlanOf({ stepKey: 'GATE', steps: BIZ })
  assert.equal(p.label.startsWith('확인 2/'), true)
  assert.equal(p.total, 8)
})

test('stepPlanOf: 다시 만들기는 시도 번호와 다시 도는 단계만 센다', () => {
  const p = stepPlanOf({ stepKey: 'WRITING', attempt: 2, redoKeys: ['WRITING', 'ANSWER'], steps: DEV })
  assert.equal(p.label, '2차 생성 1/2 (글, 정답)')
  const states = Object.fromEntries(p.steps.map((s) => [s.key, s.state]))
  assert.equal(states.BLUEPRINT, 'done')
  assert.equal(states.CODE, 'done') // 그대로 두는 단계
  assert.equal(states.ANSWER, 'todo')
  assert.equal(p.done, 2)
})

test('stepPlanOf: TRANSLATE 세부와 건너뛴 단계', () => {
  const steps = DEV.filter((s) => s.key !== 'FILLER')
  const p = stepPlanOf({ stepKey: 'TRANSLATE', stepDetail: 'C++ 2/3', steps })
  assert.equal(p.total, 9)
  assert.equal(p.detail, 'C++ 2/3')
  assert.equal(p.label, '확인 4/4 언어판')
})

test('stepPlanOf: stepKey 가 없거나 계획에 없으면 null (옛 방식)', () => {
  assert.equal(stepPlanOf({ stepKey: null, steps: DEV }), null)
  assert.equal(stepPlanOf({ steps: DEV }), null)
  assert.equal(stepPlanOf({ stepKey: 'SAVE', steps: [] }), null)
  assert.equal(stepPlanOf({ stepKey: 'QUESTIONS', steps: DEV }), null)
})

import {
  stageBadge,
  statusKindOf,
  workKindOfStep,
  translateLang,
  costView,
  listTabOf,
  hasUnreadDone,
  isWaitingKind,
} from '../src/data/taskGenJobs.ts'

test('stageBadge: 진행 중은 단계 번호와 이름, 번호는 계획 안 위치', () => {
  const b = stageBadge(job({ stepKey: 'CODE', steps: DEV, track: 'DEV', taskCode: 'T' }))
  assert.equal(b.top, '3/10')
  assert.deepEqual(b.num, { current: 3, total: 10 })
  assert.equal(b.name, '시작 코드')
  assert.equal(b.retry, null)
  assert.equal(b.tone, 'run')
  assert.equal(stageBadge(job({ stepKey: 'GATE', steps: BIZ })).top, '6/8')
})

test('stageBadge: 다시 만들기는 다시 N차를 붙인다', () => {
  const b = stageBadge(job({ stepKey: 'WRITING', attempt: 2, redoKeys: ['WRITING', 'ANSWER'], steps: DEV }))
  assert.equal(b.top, '2/10')
  assert.equal(b.name, '글')
  assert.equal(b.retry, '다시 2차')
})

test('stageBadge: 대기와 배치 결과 대기', () => {
  assert.deepEqual(
    [stageBadge(job({ status: 'QUEUED', queuePosition: 2 })).top, stageBadge(job({ status: 'QUEUED', queuePosition: 2 })).name],
    ['대기', '2번째'],
  )
  assert.equal(stageBadge(job({ status: 'QUEUED', waitingReason: '실전 회차 진행 중' })).name, '회차 끝나면 시작')
  const b = stageBadge(job({ stepKey: 'GATE', steps: DEV, waitingBatch: true }))
  assert.equal(b.top, '7/10')
  assert.equal(b.name, '결과 대기')
  assert.equal(b.tone, 'wait')
  const old = stageBadge(job({ waitingBatch: true }))
  assert.equal(old.name, '결과 대기')
  assert.equal(old.tone, 'wait')
})

test('stageBadge: 계획이 없는 옛 응답은 진행과 단계 글', () => {
  const b = stageBadge(job({ step: '설계도 작성 중' }))
  assert.equal(b.top, '진행')
  assert.equal(b.num, null)
  assert.equal(b.name, '생성 중')
})

test('stageBadge: 완료, 검수 실패, 삭제, 실패, 취소', () => {
  assert.deepEqual(stageBadge(job({ status: 'DONE', taskCode: 'T1', passed: true })), {
    top: '완료',
    num: null,
    name: '통과',
    retry: null,
    tone: 'done',
  })
  const bad = stageBadge(job({ status: 'DONE', taskCode: 'T1', passed: false }))
  assert.equal(bad.top, '완료')
  assert.equal(bad.name, '검수 실패')
  assert.equal(bad.tone, 'fail')
  assert.equal(stageBadge(job({ status: 'DONE', taskCode: 'T1', taskDeleted: true })).top, '삭제됨')
  assert.equal(stageBadge(job({ status: 'FAILED', error: 'x' })).top, '실패')
  assert.equal(stageBadge(job({ status: 'CANCELED' })).top, '취소')
})

test('stageBadge: 번역 단계는 어느 언어인지 보인다', () => {
  assert.equal(stageBadge(job({ stepKey: 'TRANSLATE', steps: DEV, stepDetail: 'C++ 2/3' })).name, 'C++ 번역')
  assert.equal(stageBadge(job({ stepKey: 'TRANSLATE', steps: DEV, stepDetail: 'Python' })).name, 'Python 번역')
  assert.equal(stageBadge(job({ stepKey: 'TRANSLATE', steps: DEV, stepDetail: null })).name, '언어판')
  assert.equal(translateLang('결과 기다리는 중'), null)
  assert.equal(translateLang('2/3'), null)
})

test('workKindOfStep: 단계 키를 쓰기, 검사, 실행, 번역으로 나눈다', () => {
  for (const k of ['BLUEPRINT', 'WRITING', 'CODE', 'ANSWER', 'FILLER', 'QUESTIONS', 'SAVE']) assert.equal(workKindOfStep(k), 'write', k)
  for (const k of ['GATE', 'SOLO']) assert.equal(workKindOfStep(k), 'check', k)
  assert.equal(workKindOfStep('CODE_CHECK'), 'run')
  assert.equal(workKindOfStep('TRANSLATE'), 'translate')
  assert.equal(workKindOfStep(null), 'write')
})

test('statusKindOf: 작업 응답 값으로 상태 아이콘을 고른다', () => {
  assert.equal(statusKindOf(job({ stepKey: 'CODE', steps: DEV })), 'write')
  assert.equal(statusKindOf(job({ stepKey: 'GATE', steps: DEV })), 'check')
  assert.equal(statusKindOf(job({ stepKey: 'CODE_CHECK', steps: DEV })), 'run')
  assert.equal(statusKindOf(job({ stepKey: 'TRANSLATE', steps: DEV })), 'translate')
  assert.equal(statusKindOf(job({ step: '설계도 작성 중' })), 'write')
  assert.equal(statusKindOf(job({ stepKey: 'GATE', steps: DEV, waitingBatch: true })), 'batch')
  assert.equal(statusKindOf(job({ status: 'QUEUED' })), 'queue')
  assert.equal(statusKindOf(job({ status: 'QUEUED', waitingReason: '실전 회차 진행 중' })), 'session')
  assert.equal(statusKindOf(job({ stepKey: 'WRITING', attempt: 2, redoKeys: ['WRITING'], steps: DEV })), 'redo')
  assert.equal(statusKindOf(job({ status: 'DONE', taskCode: 'T1', passed: true })), 'done')
  assert.equal(statusKindOf(job({ status: 'DONE', taskCode: 'T1', passed: false })), 'fail')
  assert.equal(statusKindOf(job({ status: 'DONE', taskCode: null })), 'gone')
  assert.equal(statusKindOf(job({ status: 'FAILED' })), 'fail')
  assert.equal(statusKindOf(job({ status: 'CANCELED' })), 'cancel')
  assert.deepEqual(['batch', 'queue', 'session', 'write', 'redo'].map(isWaitingKind), [true, true, true, false, false])
})

test('costView: 상한 대비 비율로 색 단계를 정한다', () => {
  const v = (costUsd, costCapUsd, extra = {}) => costView({ status: 'RUNNING', costUsd, costCapUsd, error: null, ...extra })
  assert.equal(v(0.1, 0.8).level, 'base')
  assert.equal(v(0.39, 0.8).level, 'base')
  assert.equal(v(0.4, 0.8).level, 'caution')
  assert.equal(v(0.63, 0.8).level, 'caution')
  assert.equal(v(0.65, 0.8).level, 'alert')
  assert.equal(v(80, 100).level, 'alert')
  assert.equal(v(50, 100).level, 'caution')
  assert.equal(v(49, 100).level, 'base')
  assert.equal(v(0.9, 0.8).level, 'alert')
  assert.equal(v(0.21, 0.8).title, '$0.21 / 상한 $0.80')
  // 상한이 없거나 0이면 지금처럼 기본
  for (const cap of [undefined, null, 0]) assert.deepEqual(v(5, cap), { level: 'base', pct: null, title: null })
  // 상한 때문에 멈춘 작업
  assert.equal(v(0.8, 0.8, { status: 'FAILED', error: '비용 상한을 넘어 멈췄어요' }).level, 'stopped')
  assert.equal(v(0.1, 0.8, { status: 'FAILED', error: '다른 오류' }).level, 'base')
})

test('목록 탭: 주소 값이 우선이고 없으면 끝난 작업을 연 경우만 완료됨', () => {
  assert.equal(listTabOf(null, null), 'active')
  assert.equal(listTabOf('done', null), 'done')
  assert.equal(listTabOf('active', { status: 'DONE' }), 'active')
  assert.equal(listTabOf('엉뚱한 값', null), 'active')
  assert.equal(listTabOf(null, { status: 'DONE' }), 'done')
  assert.equal(listTabOf(undefined, { status: 'RUNNING' }), 'active')
})

test('완료됨 탭 점: 안 본 끝난 작업이 있을 때만', () => {
  const rows = [
    { jobId: 'a', status: 'DONE' },
    { jobId: 'b', status: 'RUNNING' },
  ]
  assert.equal(hasUnreadDone(rows, new Set()), true)
  assert.equal(hasUnreadDone(rows, new Set(['a'])), false)
  assert.equal(hasUnreadDone([{ jobId: 'b', status: 'RUNNING' }], new Set()), false)
})
