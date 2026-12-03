import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ACCENT, PALETTES, TIER_ORDER, UNRANKED, gemOf, mixHex, polygon, shadeForAngle, starPath,
  tierAura, tierGlint, tierIconAnimates, tierIconDetail, tierMotion,
} from '../src/lib/tierGem.ts'

const SHADES = ['hi', 'lite', 'base', 'dark', 'deep']
const HEX = /^#[0-9a-f]{6}$/i

test('티어 일곱 단계 모두 팔레트가 있고 밝기 단계가 위에서 아래로 어두워진다', () => {
  assert.equal(TIER_ORDER.length, 7)
  const lum = (h) => parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11
  for (const pal of [...TIER_ORDER.map((t) => PALETTES[t]), ACCENT, UNRANKED]) {
    for (const s of [...SHADES, 'glow']) assert.match(pal[s], HEX)
    const l = SHADES.map((s) => lum(pal[s]))
    assert.deepEqual([...l].sort((a, b) => b - a), l, 'hi 가 가장 밝고 deep 이 가장 어둡다')
  }
})

test('크기별 디테일: 16px 은 단순화, 32px 은 중간, 64px 이상은 전체', () => {
  assert.equal(tierIconDetail(16), 'min')
  assert.equal(tierIconDetail(22), 'min')
  assert.equal(tierIconDetail(24 + 8), 'mid')
  assert.equal(tierIconDetail(40), 'mid')
  assert.equal(tierIconDetail(64), 'full')
  assert.equal(tierIconDetail(96), 'full')
})

test('위 티어만 움직인다: 다이아·마스터·챌린저, 입자는 챌린저만', () => {
  for (const t of ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', null]) assert.deepEqual(tierMotion(t), { sweep: false, sparkles: false })
  assert.deepEqual(tierMotion('DIAMOND'), { sweep: true, sparkles: false })
  assert.deepEqual(tierMotion('MASTER'), { sweep: true, sparkles: false })
  assert.deepEqual(tierMotion('CHALLENGER'), { sweep: true, sparkles: true })
})

test('움직임은 켜짐 요청, 모션 허용, 충분한 크기가 모두 맞아야 한다', () => {
  assert.deepEqual(tierIconAnimates('CHALLENGER', 64, true, true), { sweep: true, sparkles: true })
  assert.deepEqual(tierIconAnimates('DIAMOND', 64, true, true), { sweep: true, sparkles: false })
  assert.deepEqual(tierIconAnimates('CHALLENGER', 64, false, true), { sweep: false, sparkles: false }, '목록처럼 끄는 곳')
  assert.deepEqual(tierIconAnimates('CHALLENGER', 64, true, false), { sweep: false, sparkles: false }, '움직임 줄이기')
  assert.deepEqual(tierIconAnimates('CHALLENGER', 16, true, true), { sweep: false, sparkles: false }, '16px 은 정지')
  assert.deepEqual(tierIconAnimates('CHALLENGER', 24, true, true), { sweep: true, sparkles: false }, '작으면 입자는 뺀다')
  assert.deepEqual(tierIconAnimates('GOLD', 64, true, true), { sweep: false, sparkles: false })
})

test('빛은 왼쪽 위에서 온다', () => {
  assert.equal(shadeForAngle(-135), 'hi')
  assert.equal(shadeForAngle(-90), 'lite')
  assert.equal(shadeForAngle(-45), 'base')
  assert.equal(shadeForAngle(0), 'dark')
  assert.equal(shadeForAngle(45), 'deep')
  assert.equal(shadeForAngle(225), 'hi', '360도 돌려도 같다')
})

test('다각형 꼭짓점 수와 위치', () => {
  const p = polygon(32, 32, 10, 10, 4, 0)
  assert.deepEqual(p, [[42, 32], [32, 42], [22, 32], [32, 22]])
})

test('모든 보석 면이 64칸 그림 안에 있고 면 경로가 만들어진다', () => {
  for (const t of TIER_ORDER) {
    const g = gemOf(t)
    if (g.kind === 'smooth') { assert.match(g.path, /^M/); continue }
    assert.ok(g.facets.length >= 6, `${t} 면 수`)
    for (const f of g.facets) {
      assert.ok(SHADES.includes(f.shade))
      for (const [x, y] of f.pts) assert.ok(x >= 0 && x <= 64 && y >= 0 && y <= 64, `${t} ${x},${y}`)
    }
    assert.ok(g.facets.some((f) => !f.fine), `${t} 작은 크기에 남길 큰 면`)
  }
})

test('성장이 보이게: 브론즈는 면이 적고 위 티어일수록 면이 많다', () => {
  const n = (t) => gemOf(t).facets.length
  assert.ok(n('BRONZE') <= n('GOLD'))
  assert.ok(n('GOLD') < n('PLATINUM'))
  assert.ok(n('GOLD') < n('DIAMOND'))
  assert.ok(n('DIAMOND') < n('MASTER'))
  assert.ok(n('PLATINUM') < n('CHALLENGER'))
  assert.equal(gemOf('SILVER').kind, 'smooth')
  assert.ok(gemOf('CHALLENGER').facets.some((f) => f.accent), '챌린저 금색 받침')
})

test('바깥 빛은 원석에 없고 위 티어일수록 강하다', () => {
  assert.equal(tierAura(null), 0)
  assert.equal(tierAura('BRONZE'), 0)
  assert.equal(tierAura('SILVER'), 0)
  const a = TIER_ORDER.slice(2).map(tierAura)
  for (let i = 1; i < a.length; i++) assert.ok(a[i] > a[i - 1], `${TIER_ORDER[i + 2]} 빛`)
})

test('모서리 하이라이트도 64칸 안에 있다', () => {
  for (const t of TIER_ORDER) {
    const g = gemOf(t)
    if (g.kind !== 'faceted' || !g.edges) continue
    for (const e of g.edges) for (const [x, y] of e) assert.ok(x >= 0 && x <= 64 && y >= 0 && y <= 64, `${t} ${x},${y}`)
  }
})

test('색 섞기', () => {
  assert.equal(mixHex('#000000', '#ffffff', 0), '#000000')
  assert.equal(mixHex('#000000', '#ffffff', 1), '#ffffff')
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080')
})

test('반사광은 골드부터, 별 경로는 닫힌다', () => {
  assert.equal(tierGlint('BRONZE'), null)
  assert.equal(tierGlint(null), null)
  assert.ok(tierGlint('GOLD'))
  assert.match(starPath(10, 10, 4), /^M10 6.*Z$/)
})
