import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ACCENT,
  PALETTES,
  TIER_ORDER,
  UNRANKED,
  gemOf,
  mixHex,
  rayPath,
  shadeForAngle,
  starPath,
  tierAura,
  tierIconAnimates,
  tierIconDetail,
  tierLook,
  tierMotion,
} from '../src/lib/tierGem.ts'
import { BACK_SPIKES, BAND_FRONT, CROWN_INSIDE, FRONT_SPIKES } from '../src/lib/tierCrown.ts'

const SHADES = ['hi', 'lite', 'base', 'dark', 'deep']
const HEX = /^#[0-9a-f]{6}$/i
const inBox = ([x, y]) => x >= 0 && x <= 64 && y >= 0 && y <= 64

test('티어 일곱 단계 모두 팔레트가 있고 밝기 단계가 위에서 아래로 어두워진다', () => {
  assert.equal(TIER_ORDER.length, 7)
  const lum = (h) => parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11
  for (const pal of [...TIER_ORDER.map((t) => PALETTES[t]), ACCENT, UNRANKED]) {
    for (const s of [...SHADES, 'glow']) assert.match(pal[s], HEX)
    const l = SHADES.map((s) => lum(pal[s]))
    assert.deepEqual(
      [...l].sort((a, b) => b - a),
      l,
      'hi 가 가장 밝고 deep 이 가장 어둡다',
    )
  }
})

test('크기별 디테일: 16px 은 단순화, 32px 은 중간, 64px 이상은 전체', () => {
  assert.equal(tierIconDetail(16), 'min')
  assert.equal(tierIconDetail(22), 'min')
  assert.equal(tierIconDetail(32), 'mid')
  assert.equal(tierIconDetail(40), 'mid')
  assert.equal(tierIconDetail(64), 'full')
})

test('마스터, 챌린저만 움직이고 다이아는 정지', () => {
  for (const t of ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', null]) {
    assert.deepEqual(tierMotion(t), { sweep: false, sparkles: false, pulse: false }, String(t))
  }
  for (const t of ['MASTER', 'CHALLENGER']) assert.deepEqual(tierMotion(t), { sweep: true, sparkles: true, pulse: true })
})

test('움직임은 켜짐 요청, 모션 허용, 충분한 크기가 모두 맞아야 한다', () => {
  const all = { sweep: true, sparkles: true, pulse: true }
  const none = { sweep: false, sparkles: false, pulse: false }
  assert.deepEqual(tierIconAnimates('CHALLENGER', 64, true, true), all)
  assert.deepEqual(tierIconAnimates('MASTER', 64, true, true), all)
  assert.deepEqual(tierIconAnimates('CHALLENGER', 64, false, true), none, '목록처럼 끄는 곳')
  assert.deepEqual(tierIconAnimates('CHALLENGER', 64, true, false), none, '움직임 줄이기')
  assert.deepEqual(tierIconAnimates('CHALLENGER', 16, true, true), none, '16px 은 정지')
  assert.deepEqual(tierIconAnimates('CHALLENGER', 24, true, true), { sweep: true, sparkles: false, pulse: true }, '작으면 입자는 뺀다')
  assert.deepEqual(tierIconAnimates('DIAMOND', 64, true, true), none)
})

test('빛은 왼쪽 위에서 온다', () => {
  assert.equal(shadeForAngle(-135), 'hi')
  assert.equal(shadeForAngle(-90), 'lite')
  assert.equal(shadeForAngle(-45), 'base')
  assert.equal(shadeForAngle(0), 'dark')
  assert.equal(shadeForAngle(45), 'deep')
  assert.equal(shadeForAngle(225), 'hi', '360도 돌려도 같다')
})

test('보석 면, 윗면, 반사선이 모두 64칸 안에 있다', () => {
  for (const t of [...TIER_ORDER, null]) {
    const g = gemOf(t)
    assert.ok(g.facets.length >= 8, `${t} 면 수`)
    for (const f of g.facets) {
      assert.ok(SHADES.includes(f.shade))
      for (const p of f.pts) assert.ok(inBox(p), `${t} ${p}`)
    }
    for (const p of [...g.table, ...g.edge]) assert.ok(inBox(p), `${t} ${p}`)
  }
})

test('보석과 왕관이 64칸 가운데에 온다(글자 옆에서 내려앉아 보이지 않게)', () => {
  const mid = (pts) => (Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))) / 2
  const g = gemOf('DIAMOND')
  const gemMid = mid([...g.facets.flatMap((f) => f.pts), ...g.table])
  assert.ok(gemMid > 30 && gemMid < 36, `보석 세로 가운데 ${gemMid}`)
  const crownMid = mid([...FRONT_SPIKES.flatMap((s) => s.outline), ...BAND_FRONT])
  assert.ok(crownMid > 28 && crownMid < 36, `왕관 세로 가운데 ${crownMid}`)
})

test('위 티어일수록 면이 많고 맑다. 마스터까지 같은 보석 모양', () => {
  const n = (t) => gemOf(t).facets.length
  assert.ok(n('BRONZE') === n('SILVER'))
  assert.ok(n('SILVER') < n('GOLD'))
  assert.ok(n('PLATINUM') < n('DIAMOND'))
  assert.equal(n('DIAMOND'), n('MASTER'))
  assert.ok(tierLook('BRONZE').glass < tierLook('SILVER').glass)
  assert.equal(tierLook('MASTER').rays.length > 0, true, '마스터 빛살')
  assert.equal(tierLook('DIAMOND').rays.length, 0, '다이아는 빛살 없음')
})

test('바깥 빛은 원석에 없고 위 티어일수록 강하다', () => {
  assert.equal(tierAura(null), 0)
  assert.equal(tierAura('BRONZE'), 0)
  assert.equal(tierAura('SILVER'), 0)
  const a = TIER_ORDER.slice(2).map(tierAura)
  for (let i = 1; i < a.length; i++) assert.ok(a[i] > a[i - 1], `${TIER_ORDER[i + 2]} 빛`)
})

test('챌린저 왕관의 뿔, 띠, 안쪽이 64칸 안에 있고 가운데 뿔이 가장 높다', () => {
  for (const s of [...BACK_SPIKES, ...FRONT_SPIKES]) for (const p of s.outline) assert.ok(inBox(p), String(p))
  for (const p of [...BAND_FRONT, ...CROWN_INSIDE]) assert.ok(inBox(p), String(p))
  const tops = FRONT_SPIKES.map((s) => s.tip[1])
  assert.equal(Math.min(...tops), FRONT_SPIKES[2].tip[1])
})

test('색 섞기, 별, 빛살 경로', () => {
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080')
  assert.match(starPath(10, 10, 4), /^M10 6.*Z$/)
  assert.match(rayPath(-90, 10, 5, 32, 34), /^M32 34L.*Z$/)
})
