const NS = 'http://www.w3.org/2000/svg'

type Pt = [number, number]
type Node = { id: string; x: number; y: number; model: ModelKey; color: string; label: string; sub: string; big?: boolean }
type Flow = { chip: string; s: string; go: [number, string[]][] }
type FaceSet = { top: string; left: string; right: string; edge: string }
type Decor = { f: 'L' | 'R' | 'T'; r?: number[]; circ?: number[]; line?: number[][]; c: string; w?: number; sw?: number; sc?: string }
type BoxOpt = { leftFill?: string; rightFill?: string; topFill?: string }
type ModelKey = 'person' | 'lock' | 'core' | 'containers' | 'queue' | 'robot' | 'db' | 'gpu' | 'bucket' | 'mail' | 'chart'
type Route = number[][]

export type FlowConfig = {
  flowMs: number
  packetSpeed: number
  nodes: Node[]
  edges: [string, string][]
  flows: Flow[]
  routes: Record<string, Route>
}

type Packet = { route: string[]; seg: number; t: number; kind: 'flow' | 'mon'; speed: number }
type Slot = { el: SVGTextElement; d: number; i: number; lit: number; shown: number; hot: boolean; col?: string }

const NODES: Node[] = [
  { id: 'user', x: 2.25, y: 12.75, model: 'person', color: '#8b5cf6', label: '응시자', sub: 'React 19 · 과제 IDE' },
  { id: 'caddy', x: 5.25, y: 12.75, model: 'lock', color: '#0891ab', label: 'CADDY', sub: 'HTTPS · 리버스 프록시' },
  { id: 'core', x: 7.5, y: 7.5, model: 'core', color: '#6c47ff', label: 'PAIR-BACK', sub: 'Spring Boot 3.5 · Java 21', big: true },
  { id: 'run', x: 2.25, y: 9.75, model: 'containers', color: '#2f6bff', label: '코드 실행', sub: 'Docker 격리 JVM' },
  { id: 'redis', x: 2.25, y: 5.25, model: 'queue', color: '#e0406f', label: '채점 큐', sub: 'Redis Streams · AOF' },
  { id: 'ai', x: 2.25, y: 2.25, model: 'robot', color: '#109463', label: 'AI 모델', sub: '출제 · 채점 · terra ×2 + haiku' },
  { id: 'db', x: 12.75, y: 9.75, model: 'db', color: '#2f5bea', label: 'POSTGRESQL', sub: '+ pgvector · Flyway' },
  { id: 'vision', x: 9.75, y: 12.75, model: 'gpu', color: '#c27400', label: '감독 추론', sub: 'pAIr-vision · RunPod GPU' },
  { id: 's3', x: 12.75, y: 12.75, model: 'bucket', color: '#5e8f12', label: 'AWS S3', sub: '웹캠 증거 · 대상자 CSV' },
  { id: 'mail', x: 12.75, y: 6.75, model: 'mail', color: '#c026d3', label: 'SMTP', sub: '입장 링크 · 알림' },
  { id: 'mon', x: 6.75, y: 2.25, model: 'chart', color: '#64748b', label: '모니터링', sub: 'Prometheus · Grafana' },
]
const EDGES: [string, string][] = [
  ['user', 'caddy'],
  ['caddy', 'core'],
  ['core', 'run'],
  ['core', 'redis'],
  ['redis', 'ai'],
  ['ai', 'core'],
  ['core', 'db'],
  ['core', 'vision'],
  ['core', 's3'],
  ['core', 'mail'],
  ['core', 'mon'],
]
const FLOWS_RAW: Flow[] = [
  {
    chip: '응시',
    s: '코드 격리 실행',
    go: [
      [0, ['user', 'caddy', 'core', 'run']],
      [1800, ['run', 'core', 'caddy', 'user']],
    ],
  },
  {
    chip: '채점',
    s: 'AI 3회 채점',
    go: [
      [0, ['core', 'redis']],
      [700, ['redis', 'ai']],
      [950, ['redis', 'ai']],
      [1200, ['redis', 'ai']],
      [2400, ['ai', 'core', 'db']],
    ],
  },
  {
    chip: '알림',
    s: '입장 링크 발송',
    go: [
      [0, ['core', 'db']],
      [700, ['core', 'mail']],
      [950, ['core', 'mail']],
      [1200, ['core', 'mail']],
    ],
  },
  {
    chip: '감독',
    s: '카메라 감독',
    go: [
      [0, ['user', 'caddy', 'core', 'vision']],
      [1800, ['vision', 'core', 's3']],
      [2000, ['core', 'db']],
    ],
  },
]
const ROUTES: Record<string, Route> = {
  'user|caddy': [
    [2.25, 12.75],
    [3, 12],
    [4.5, 12],
    [5.25, 12.75],
  ],
  'caddy|core': [
    [5.25, 12.75],
    [6, 12],
    [7.5, 12],
    [7.5, 7.5],
  ],
  'core|run': [
    [7.5, 7.5],
    [7.5, 9],
    [3, 9],
    [2.25, 9.75],
  ],
  'core|redis': [
    [7.5, 7.5],
    [7.5, 6],
    [3, 6],
    [2.25, 5.25],
  ],
  'redis|ai': [
    [2.25, 5.25],
    [1.5, 4.5],
    [1.5, 3],
    [2.25, 2.25],
  ],
  'ai|core': [
    [2.25, 2.25],
    [3, 3],
    [3, 4.5],
    [7.5, 4.5],
    [7.5, 7.5],
  ],
  'core|db': [
    [7.5, 7.5],
    [10.5, 7.5],
    [10.5, 9],
    [12, 9],
    [12.75, 9.75],
  ],
  'core|vision': [
    [7.5, 7.5],
    [7.5, 9],
    [9, 9],
    [9, 12],
    [9.75, 12.75],
  ],
  'core|s3': [
    [7.5, 7.5],
    [10.5, 7.5],
    [10.5, 12],
    [12, 12],
    [12.75, 12.75],
  ],
  'core|mail': [
    [7.5, 7.5],
    [12, 7.5],
    [12.75, 6.75],
  ],
  'core|mon': [
    [7.5, 7.5],
    [7.5, 3],
    [6.75, 2.25],
  ],
}

export const PAIR_FLOW_VIEWBOX = '-160 -40 1720 1000'

export const PAIR_FLOW: FlowConfig = {
  flowMs: 2600,
  packetSpeed: 4,
  nodes: NODES,
  edges: EDGES,
  flows: FLOWS_RAW.map((f) => ({ ...f, go: f.go.map(([d, r]) => [d * 0.45, r] as [number, string[]]) })),
  routes: ROUTES,
}

const ICON: Record<string, string> = {
  응시: 'm16 18 6-6-6-6M8 6l-6 6 6 6',
  채점: 'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 14l2 2 4-4',
  감독: 'm16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 10.5M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
  알림: 'M22 7l-9 5.7a2 2 0 0 1-2 0L2 7M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
}
const PIN_AT: Record<string, string[]> = { 알림: ['mail'], 응시: ['run'], 감독: ['vision'], 채점: ['ai'] }

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => {
  const A = hex(a),
    B = hex(b)
  return (
    '#' +
    A.map((v, i) =>
      Math.round(v + (B[i] - v) * t)
        .toString(16)
        .padStart(2, '0'),
    ).join('')
  )
}
const faces = (c: string): FaceSet => ({
  top: mix(c, '#ffffff', 0.42),
  left: c,
  right: mix(c, '#1b1240', 0.28),
  edge: mix(c, '#1b1240', 0.4),
})
const P = (a: Pt[]) => a.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')

export function mountPairFlow(svg: SVGSVGElement, cfg: FlowConfig = PAIR_FLOW): { stop: () => void } {
  const T = 56,
    N = 15,
    OX = 700,
    OY = 96 /* 판: 15(1.5칸 × 10) */
  const iso = (x: number, y: number, z = 0): Pt => [OX + (x - y) * T, OY + ((x + y) * T) / 2 - z * 62]
  const el = <K extends keyof SVGElementTagNameMap>(
    tag: K,
    at: Record<string, string | number> = {},
    parent: Element = svg,
  ): SVGElementTagNameMap[K] => {
    const e = document.createElementNS(NS, tag)
    for (const k in at) e.setAttribute(k, String(at[k]))
    parent.appendChild(e)
    return e
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const ACT = { core: -1e9 } /* 코어에 데이터가 들고 나간 마지막 시각(커패시터 윗면 테두리가 반짝) */

  function box(
    x0: number,
    y0: number,
    z0: number,
    sx: number,
    sy: number,
    sz: number,
    c: string | FaceSet,
    decor: Decor[] = [],
    o: BoxOpt = {},
  ) {
    const f = typeof c === 'string' ? faces(c) : c,
      z1 = z0 + sz
    const L = [iso(x0, y0 + sy, z0), iso(x0 + sx, y0 + sy, z0), iso(x0 + sx, y0 + sy, z1), iso(x0, y0 + sy, z1)]
    const R = [iso(x0 + sx, y0, z0), iso(x0 + sx, y0 + sy, z0), iso(x0 + sx, y0 + sy, z1), iso(x0 + sx, y0, z1)]
    const Tp = [iso(x0, y0, z1), iso(x0 + sx, y0, z1), iso(x0 + sx, y0 + sy, z1), iso(x0, y0 + sy, z1)]
    const st = `stroke="${f.edge}" stroke-opacity=".35" stroke-width=".8" stroke-linejoin="round"`
    let s = `<polygon points="${P(L)}" fill="${o.leftFill || f.left}" ${st}/><polygon points="${P(R)}" fill="${o.rightFill || f.right}" ${st}/>`
    s += `<polygon points="${P(Tp)}" fill="${o.topFill || f.top}" ${st}/>`
    s += `<polyline points="${P([Tp[3], Tp[0], Tp[1]])}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1"/>`
    const map = {
      L: (u: number, v: number) => iso(x0 + u, y0 + sy, z0 + v),
      R: (u: number, v: number) => iso(x0 + sx, y0 + u, z0 + v),
      T: (u: number, v: number) => iso(x0 + u, y0 + v, z1),
    }
    for (const d of decor) {
      const m = map[d.f]
      if (d.r) s += `<polygon points="${P([m(d.r[0], d.r[2]), m(d.r[1], d.r[2]), m(d.r[1], d.r[3]), m(d.r[0], d.r[3])])}" fill="${d.c}"/>`
      if (d.circ) {
        const [u, v, r] = d.circ,
          pts: Pt[] = []
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2
          pts.push(m(u + Math.cos(a) * r, v + Math.sin(a) * r))
        }
        s += `<polygon points="${P(pts)}" fill="${d.c}" ${d.sw ? `stroke="${d.sc}" stroke-width="${d.sw}"` : ''}/>`
      }
      if (d.line)
        s += `<polyline points="${P(d.line.map((p) => m(p[0], p[1])))}" fill="none" stroke="${d.c}" stroke-width="${d.w || 1.4}" stroke-linecap="round"/>`
    }
    return s
  }
  const padRaw = (cx: number, cy: number, a: number, c: string) =>
    box(cx - a, cy - a, 0, a * 2, a * 2, 0.08, {
      top: mix(c, '#ffffff', 0.82),
      left: mix(c, '#ffffff', 0.55),
      right: mix(c, '#ffffff', 0.4),
      edge: c,
    })

  function corePlinth(cx: number, cy: number) {
    let s =
      box(cx - 1.4, cy - 1.4, 0, 2.8, 2.8, 0.3, { top: '#ffffff', left: '#ffffff', right: '#ffffff', edge: '#6c47ff' }, [], {
        leftFill: 'url(#pfBandL)',
        rightFill: 'url(#pfBandR)',
      }) + box(cx - 1.1, cy - 1.1, 0.3, 2.2, 2.2, 0.18, { top: '#f4f1ff', left: '#e3dcff', right: '#c9bdf7', edge: '#6c47ff' })
    const k = Math.max(0, 1 - (performance.now() - ACT.core) / 450)
    const caps = [
      [-1.18, -1.18],
      [1.18, -1.18],
      [-1.18, 1.18],
      [1.18, 1.18],
    ]
    caps.forEach(([dx, dy], i) => {
      const [x, y] = [cx + dx, cy + dy],
        [bx0, by0] = iso(x, y, 0.3),
        [tx0, ty0] = iso(x, y, 0.62),
        rx = 10,
        ry = 5
      const body = i % 2 ? '#2f5bea' : '#6c47ff',
        dark = mix(body, '#1b1240', 0.35)
      let cap = '',
        led = ''
      cap += `<path d="M${bx0 - rx} ${by0}L${tx0 - rx} ${ty0}A${rx} ${ry} 0 0 0 ${tx0 + rx} ${ty0}L${bx0 + rx} ${by0}A${rx} ${ry} 0 0 1 ${bx0 - rx} ${by0}z" fill="${body}" stroke="${dark}" stroke-width=".8"/>`
      cap += `<path d="M${bx0 - rx} ${by0}A${rx} ${ry} 0 0 0 ${bx0 + rx} ${by0}" fill="none" stroke="${dark}" stroke-width="1"/>`
      cap += `<rect x="${tx0 - rx}" y="${ty0}" width="${rx * 2}" height="3" fill="${mix(body, '#ffffff', 0.35)}" opacity=".9"/>`
      cap += `<ellipse cx="${tx0}" cy="${ty0}" rx="${rx}" ry="${ry}" fill="#e9ecf4" stroke="#9aa3b6" stroke-width=".8"/>`
      cap += `<path d="M${tx0 - 5} ${ty0 - 2.5}L${tx0 + 5} ${ty0 + 2.5}M${tx0 + 5} ${ty0 - 2.5}L${tx0 - 5} ${ty0 + 2.5}" stroke="#aab2c4" stroke-width="1"/>`
      if (k > 0.02) {
        led += `<ellipse cx="${tx0}" cy="${ty0}" rx="${(rx + 3 + k * 4).toFixed(1)}" ry="${((rx + 3 + k * 4) / 2).toFixed(1)}" fill="#7be000" opacity="${(k * 0.4).toFixed(2)}" filter="url(#pfBlur)"/>`
        cap += `<ellipse cx="${tx0}" cy="${ty0}" rx="${rx}" ry="${ry}" fill="none" stroke="${mix('#9aa3b6', '#5ccf00', k)}" stroke-width="${(1 + k * 1.6).toFixed(1)}"/>`
      }
      s += led + cap /* 빛 번짐은 뚜껑 뒤에 깔고 테두리는 뚜껑 위에 */
    })
    return s
  }

  function coreNew(n: Node) {
    const { x: cx, y: cy } = n,
      C = 1.1,
      z0 = 0.62,
      zt = z0 + 0.2
    let s = corePlinth(cx, cy)
    const [gx, gy] = iso(cx, cy, 0.48)
    s += `<ellipse cx="${gx}" cy="${gy}" rx="58" ry="29" fill="#6c47ff" opacity=".22" filter="url(#pfBlur)"/>`
    /* 윗면을 45° 돌려 써야 화면에서 심볼이 똑바로 선 것처럼 보임 */
    const k = (C * 0.5) / 24
    const sym = (x: number, y: number): [number, number] => {
      const dx = x - 14.5,
        dy = y - 16
      return [C / 2 + (dx + dy) * k, C / 2 + (dy - dx) * k]
    }
    const NL = 5,
      LW = 0.07,
      ARM = 0.1,
      MET: FaceSet = { top: '#f4f6fb', left: '#c3cad8', right: '#9aa3b6', edge: '#5f6880' },
      BASE = 0.48
    const leg = (side: string, u: number) => {
      const zA = z0 + 0.03,
        h = zA - BASE
      if (side === 'b')
        return box(cx + u, cy - C / 2 - ARM, zA, LW, ARM, 0.035, MET) + box(cx + u, cy - C / 2 - ARM - 0.03, BASE, LW, 0.03, h + 0.035, MET)
      if (side === 'l')
        return box(cx - C / 2 - ARM, cy + u, zA, ARM, LW, 0.035, MET) + box(cx - C / 2 - ARM - 0.03, cy + u, BASE, 0.03, LW, h + 0.035, MET)
      if (side === 'f')
        return box(cx + u, cy + C / 2, zA, LW, ARM, 0.035, MET) + box(cx + u, cy + C / 2 + ARM, BASE, LW, 0.03, h + 0.035, MET)
      return box(cx + C / 2, cy + u, zA, ARM, LW, 0.035, MET) + box(cx + C / 2 + ARM, cy + u, BASE, 0.03, LW, h + 0.035, MET)
    }
    const us = Array.from({ length: NL }, (_, i) => -C / 2 + ((i + 0.5) * C) / NL - LW / 2)
    for (const u of us) s += leg('b', u) + leg('l', u)
    s += box(
      cx - C / 2,
      cy - C / 2,
      z0,
      C,
      C,
      0.2,
      { top: '#7c5cff', left: '#6c47ff', right: '#4a2fc4', edge: '#3d2a9e' },
      [
        { f: 'T', line: [sym(10, 7), sym(10, 25)], c: '#ffffff', w: 2.6 },
        { f: 'T', line: [sym(10, 13), sym(19, 19), sym(19, 25)], c: '#ffffff', w: 2.6 },
        { f: 'T', circ: [...sym(10, 7), 3 * k], c: '#ffffff' },
        { f: 'T', circ: [...sym(19, 25), 3 * k], c: '#b9f86a' },
      ],
      { topFill: 'url(#pfChipTop)' },
    )
    for (const u of us) s += leg('f', u) + leg('r', u) /* 앞쪽 두 변 다리는 칩 다음에 */
    const W = 92,
      H = 36,
      zb = zt + 0.3
    const [ctx, cty] = iso(cx, cy, zt),
      [cbx, cby] = iso(cx, cy, zb)
    s += `<polygon points="${P([
      [ctx - 16, cty],
      [ctx + 16, cty],
      [cbx + W * 0.38, cby],
      [cbx - W * 0.38, cby],
    ])}" fill="url(#pfBeam)"/>`
    const X = cbx - W / 2,
      Y = cby
    s +=
      `<g transform="translate(${X.toFixed(1)},${Y.toFixed(1)})">` +
      `<rect x="2" y="${-H + 4}" width="${W}" height="${H}" rx="10" fill="#3b2a80" opacity=".14" filter="url(#pfBlur)"/>` +
      `<rect x="0" y="${-H}" width="${W}" height="${H}" rx="10" fill="#ffffff" fill-opacity=".9" stroke="#6c47ff" stroke-width="1.6"/>` +
      `<linearGradient id="pfWordU" gradientUnits="userSpaceOnUse" x1="${W / 2 - 12}" x2="${W / 2 + 12}" y1="0" y2="0"><stop offset="0" stop-color="#8b5cf6"/><stop offset=".45" stop-color="#6c47ff"/><stop offset="1" stop-color="#2f5bea"/></linearGradient>` +
      `<text x="${W / 2}" y="-10" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,monospace" font-weight="700" font-size="21" letter-spacing="-1.2" fill="#14142b">p<tspan fill="url(#pfWordU)">AI</tspan>r</text>` +
      `</g>`
    return s
  }

  const MODELS: Record<ModelKey, (n: Node, t: number) => string> = {
    person(n, t) {
      const { x: cx, y: cy, color: c } = n,
        b = Math.sin(t * 2) * 0.015
      return (
        box(cx - 0.2, cy - 0.08, 0.08, 0.14, 0.16, 0.34, '#3b2a80') +
        box(cx + 0.06, cy - 0.08, 0.08, 0.14, 0.16, 0.34, '#3b2a80') +
        box(cx - 0.26, cy - 0.14, 0.42 + b, 0.52, 0.28, 0.44, c, [{ f: 'L', r: [0.2, 0.32, 0.1, 0.34], c: mix(c, '#fff', 0.5) }]) +
        box(cx - 0.19, cy - 0.13, 0.88 + b, 0.38, 0.26, 0.32, '#f3c9a8', [
          { f: 'L', r: [0.08, 0.13, 0.14, 0.2], c: '#14142b' },
          { f: 'L', r: [0.25, 0.3, 0.14, 0.2], c: '#14142b' },
        ]) +
        box(cx - 0.21, cy - 0.15, 1.18 + b, 0.42, 0.3, 0.08, '#3b2a80')
      )
    },
    lock(n) {
      const { x: cx, y: cy, color: c } = n
      return (
        box(cx - 0.21, cy - 0.05, 0.6, 0.1, 0.1, 0.34, '#9aa3b8') +
        box(cx + 0.11, cy - 0.05, 0.6, 0.1, 0.1, 0.34, '#9aa3b8') +
        box(cx - 0.21, cy - 0.05, 0.9, 0.42, 0.1, 0.1, '#9aa3b8') +
        box(cx - 0.34, cy - 0.24, 0.08, 0.68, 0.48, 0.55, c, [
          { f: 'L', circ: [0.34, 0.32, 0.07], c: '#14142b' },
          { f: 'L', r: [0.31, 0.37, 0.12, 0.28], c: '#14142b' },
        ])
      )
    },
    core: (n) => coreNew(n),
    containers(n, t) {
      const { x: cx, y: cy, color: c } = n,
        j = Math.max(0, Math.sin(t * 2.4)) * 0.06
      const rib = (u: number): Decor => ({
        f: 'L',
        line: [
          [u, 0.05],
          [u, 0.3],
        ],
        c: mix(c, '#1b1240', 0.25),
        w: 1,
      })
      return (
        box(cx - 0.46, cy - 0.36, 0.08, 0.44, 0.72, 0.34, c, [0.1, 0.2, 0.3].map(rib)) +
        box(cx + 0.04, cy - 0.36, 0.08, 0.44, 0.72, 0.34, c, [0.1, 0.2, 0.3].map(rib)) +
        box(cx - 0.2, cy - 0.36, 0.42 + j, 0.44, 0.72, 0.34, '#5b86ff', [0.1, 0.2, 0.3].map(rib))
      )
    },
    queue(n, t) {
      const { x: cx, y: cy, color: c } = n
      let s = box(cx - 0.2, cy - 0.58, 0.08, 0.4, 1.16, 0.08, '#c9cedc', [{ f: 'T', r: [0.17, 0.23, 0.05, 1.11], c: '#aeb4c6' }])
      const PP = 0.9,
        u = (t / PP) % 1,
        k = Math.floor(t / PP),
        q = Math.min(1, u / 0.55),
        e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2,
        gap = 0.27
      const SH = [c, mix(c, '#ffffff', 0.28), mix(c, '#1b1240', 0.12)]
      for (let i = 0; i < 5; i++) {
        const pp = i - e
        let op = 1
        if (pp < 0) op = Math.max(0, 1 + pp * 1.6)
        if (pp > 3) op = Math.max(0, 1 - (pp - 3) * 1.6)
        if (op <= 0) continue
        const y = cy - 0.44 + pp * gap,
          col = SH[(k + i) % SH.length]
        s += `<g opacity="${op.toFixed(2)}">` + box(cx - 0.12, y - 0.1, 0.16, 0.24, 0.2, 0.2, col) + `</g>`
      }
      return s
    },
    robot(n, t) {
      const { x: cx, y: cy, color: c } = n,
        blink = t % 3.2 > 3.05 ? 0.02 : 0.1,
        glow = (Math.sin(t * 4) + 1) / 2
      return (
        box(cx - 0.28, cy - 0.22, 0.08, 0.56, 0.44, 0.38, c, [{ f: 'L', r: [0.18, 0.38, 0.12, 0.26], c: mix(c, '#fff', 0.6) }]) +
        box(cx - 0.34, cy - 0.28, 0.46, 0.68, 0.56, 0.44, '#f0f1f7', [
          { f: 'L', r: [0.12, 0.28, 0.22, 0.22 + blink], c: '#14142b' },
          { f: 'L', r: [0.4, 0.56, 0.22, 0.22 + blink], c: '#14142b' },
          { f: 'L', r: [0.2, 0.48, 0.08, 0.12], c },
          { f: 'R', r: [0.2, 0.36, 0.16, 0.3], c },
        ]) +
        box(cx - 0.03, cy - 0.03, 0.9, 0.06, 0.06, 0.2, '#9aa3b8') +
        box(cx - 0.07, cy - 0.07, 1.1, 0.14, 0.14, 0.14, mix('#109463', '#b9f86a', glow))
      )
    },
    db(n, t) {
      const { x: cx, y: cy, color: c } = n
      let s = ''
      ;[0, 1, 2].forEach((i) => {
        const on = (Math.floor(t * 3) + i) % 3 === 0
        s += box(cx - 0.38, cy - 0.38, 0.08 + i * 0.3, 0.76, 0.76, 0.26, c, [
          { f: 'L', r: [0.56, 0.64, 0.1, 0.16], c: on ? '#b9f86a' : '#ffffff' },
          { f: 'L', r: [0.08, 0.4, 0.11, 0.15], c: mix(c, '#fff', 0.45) },
        ])
      })
      return s
    },
    gpu(n, t) {
      const { x: cx, y: cy, color: c } = n,
        a = t * 6
      const fan = (u: number): Decor[] => {
        const d: Decor[] = [{ f: 'L', circ: [u, 0.25, 0.15], c: '#2b2140' }]
        for (let k = 0; k < 3; k++) {
          const q = a + k * 2.09
          d.push({
            f: 'L',
            line: [
              [u, 0.25],
              [u + Math.cos(q) * 0.13, 0.25 + Math.sin(q) * 0.13],
            ],
            c: '#ffffff',
            w: 1.6,
          })
        }
        return d
      }
      return (
        box(cx - 0.5, cy - 0.34, 0.08, 1.0, 0.68, 0.5, c, [...fan(0.27), ...fan(0.73)]) +
        box(cx - 0.44, cy - 0.28, 0.58, 0.88, 0.56, 0.06, '#2b2140') +
        box(cx - 0.1, cy - 0.1, 0.64, 0.2, 0.2, 0.12, '#ffffff', [{ f: 'L', circ: [0.1, 0.06, 0.04], c: '#14142b' }])
      )
    },
    bucket(n) {
      const { x: cx, y: cy, color: c } = n
      return (
        box(cx - 0.28, cy - 0.28, 0.08, 0.56, 0.56, 0.2, mix(c, '#1b1240', 0.1)) +
        box(cx - 0.34, cy - 0.34, 0.28, 0.68, 0.68, 0.2, c) +
        box(cx - 0.4, cy - 0.4, 0.48, 0.8, 0.8, 0.22, mix(c, '#fff', 0.15), [{ f: 'L', r: [0.06, 0.74, 0.14, 0.17], c: '#ffffff' }])
      )
    },
    mail(n, t) {
      const { x: cx, y: cy, color: c } = n,
        h = Math.max(0, Math.sin(t * 2)) * 0.12
      return box(cx - 0.44, cy - 0.3, 0.08 + h, 0.88, 0.6, 0.16, '#ffffff', [
        {
          f: 'T',
          line: [
            [0, 0],
            [0.44, 0.32],
            [0.88, 0],
          ],
          c,
          w: 2,
        },
        { f: 'L', r: [0, 0.88, 0, 0.04], c },
      ])
    },
    chart(n, t) {
      const { x: cx, y: cy, color: c } = n
      let s = box(cx - 0.46, cy - 0.3, 0.08, 0.92, 0.6, 0.06, '#c9cedc')
      for (let i = 0; i < 4; i++) {
        const h = 0.2 + (Math.sin(t * 1.8 + i * 1.3) + 1) * 0.22
        s += box(cx - 0.4 + i * 0.22, cy - 0.08, 0.14, 0.16, 0.18, h, i === 3 ? c : mix(c, '#fff', 0.35))
      }
      return s
    },
  }

  svg.innerHTML = `<defs>
    <linearGradient id="pfBandL" x1="0" x2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset=".55" stop-color="#6c47ff"/><stop offset="1" stop-color="#2f5bea"/></linearGradient>
    <linearGradient id="pfBandR" x1="0" x2="1"><stop offset="0" stop-color="#2f5bea"/><stop offset="1" stop-color="#0891ab"/></linearGradient>
    <linearGradient id="pfTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f1edff"/></linearGradient>
    <linearGradient id="pfSideL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9bdf7"/><stop offset="1" stop-color="#a68bff"/></linearGradient>
    <linearGradient id="pfSideR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b6c6ff"/><stop offset="1" stop-color="#8aa2f5"/></linearGradient>
    <linearGradient id="pfChipTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset=".5" stop-color="#6c47ff"/><stop offset="1" stop-color="#2f5bea"/></linearGradient>
    <linearGradient id="pfBeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6c47ff" stop-opacity=".32"/><stop offset="1" stop-color="#6c47ff" stop-opacity="0"/></linearGradient>
    <linearGradient id="pfPinBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b5cf6" stop-opacity=".55"/><stop offset="1" stop-color="#6c47ff" stop-opacity="0"/></linearGradient>
    <linearGradient id="pfPinFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a855f7"/><stop offset=".5" stop-color="#6c47ff"/><stop offset="1" stop-color="#3b82f6"/></linearGradient>
    <filter id="pfBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="pfSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
  </defs>`
  const floor = el('g'),
    edgesG = el('g'),
    streakG = el('g'),
    padsG = el('g'),
    rippleG = el('g'),
    shadowG = el('g'),
    dyn = el('g'),
    frontG = el('g'),
    tagsG = el('g'),
    hud = el('g')
  const th = 0.35
  const [bx, by] = iso(N / 2, N / 2, -th)
  floor.innerHTML =
    `<ellipse cx="${bx}" cy="${by + 60}" rx="640" ry="150" fill="#6c47ff" opacity=".22" filter="url(#pfSoft)"/>` +
    `<polygon points="${P([iso(0, N), iso(N, N), iso(N, N, -th), iso(0, N, -th)])}" fill="url(#pfSideL)"/>` +
    `<polygon points="${P([iso(N, 0), iso(N, N), iso(N, N, -th), iso(N, 0, -th)])}" fill="url(#pfSideR)"/>` +
    `<polyline points="${P([iso(0, N, -th), iso(N, N, -th), iso(N, 0, -th)])}" fill="none" stroke="#6c47ff" stroke-opacity=".5"/>` +
    `<polygon points="${P([iso(0, 0), iso(N, 0), iso(N, N), iso(0, N)])}" fill="url(#pfTop)" stroke="#c9bdf7"/>`
  let grid = ''
  const GS = 1.5 /* 바닥 한 칸 */
  for (let i = GS; i < N - 1e-6; i += GS)
    grid += `<line x1="${iso(i, 0)[0]}" y1="${iso(i, 0)[1]}" x2="${iso(i, N)[0]}" y2="${iso(i, N)[1]}"/><line x1="${iso(0, i)[0]}" y1="${iso(0, i)[1]}" x2="${iso(N, i)[0]}" y2="${iso(N, i)[1]}"/>`
  floor.innerHTML += `<g stroke="#e3dcff" stroke-width="1">${grid}</g>`
  let dots = ''
  for (let i = GS * 2; i < N - 1e-6; i += GS * 2)
    for (let j = GS * 2; j < N - 1e-6; j += GS * 2) {
      const [x, y] = iso(i, j)
      dots += `<polygon points="${P([
        [x, y - 2.5],
        [x + 5, y],
        [x, y + 2.5],
        [x - 5, y],
      ])}"/>`
    }
  floor.innerHTML += `<g fill="#d6ccff">${dots}</g>`

  const NODE: Record<string, Node> = Object.fromEntries(cfg.nodes.map((n) => [n.id, n]))
  const ek = (a: string, b: string) => [a, b].sort().join('|')

  const edgeGeom: Record<string, { from: string; pts: Route }> = {}
  for (const [a, b] of cfg.edges) {
    const A = NODE[a],
      B = NODE[b]
    edgeGeom[ek(a, b)] = {
      from: a,
      pts: cfg.routes[a + '|' + b] || [
        [A.x, A.y],
        [B.x, B.y],
      ],
    }
  }
  const pathOf = (a: string, b: string) => {
    const g = edgeGeom[ek(a, b)]
    return g.from === a ? g.pts : [...g.pts].reverse()
  }
  const lenOf = (pts: Route) => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0)
  const pointAt = (pts: Route, t: number): [number, number, number] => {
    let d = lenOf(pts) * t
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1],
        q = pts[i],
        l = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (d <= l || i === pts.length - 1) {
        const k = l ? Math.min(1, d / l) : 0
        return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, Math.atan2(q[1] - p[1], q[0] - p[0])]
      }
      d -= l
    }
    return [pts[0][0], pts[0][1], 0]
  }

  const edgeGs: Record<string, SVGGElement> = {}
  for (const k in edgeGeom) {
    const pts = P(edgeGeom[k].pts.map((p) => iso(p[0], p[1])))
    const g = el('g', {}, edgesG)
    el(
      'polyline',
      {
        points: pts,
        fill: 'none',
        stroke: '#ece7ff',
        'stroke-width': 7,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        class: 'edge-under',
      },
      g,
    )
    edgeGs[k] = g
  }

  const SLOTS: Record<string, { list: Slot[]; L: number; from: string }> = {}
  const BITC = ['#5ccf00', '#1fbf4a', '#10c7b0', '#7b6cff', '#b55cff'] /* RunPod 라임·초록·아쿠아·라벤더·라일락 */
  const BITM = ['#9aa0b4', '#a9a4c6', '#8f96ad', '#b3aed0'] /* 모니터링용 색 빠진 숫자 */
  const rc = () => BITC[Math.floor(Math.random() * BITC.length)]
  for (const key in edgeGeom) {
    const g0 = edgeGeom[key],
      pts = g0.pts,
      L = lenOf(pts),
      [ia, ib] = key.split('|'),
      A0 = NODE[ia],
      B0 = NODE[ib],
      list: Slot[] = []
    const under = (x: number, y: number) =>
      [A0, B0].some((n) => Math.abs(x - n.x) < (n.big ? 1.05 : 0.72) && Math.abs(y - n.y) < (n.big ? 1.05 : 0.72))
    for (let d = 0.12; d < L - 0.05; d += 0.24) {
      const [gx, gy, ang] = pointAt(pts, d / L)
      if (under(gx, gy)) continue
      const dx = Math.cos(ang),
        dy = Math.sin(ang)
      let ux = (dx - dy) * 56,
        uy = (dx + dy) * 28
      const ul = Math.hypot(ux, uy)
      ux /= ul
      uy /= ul
      if (ux < 0) {
        ux = -ux
        uy = -uy
      }
      const [X, Y] = iso(gx, gy)
      const t = el(
        'text',
        {
          transform: `matrix(${ux.toFixed(3)},${uy.toFixed(3)},0,1,${X.toFixed(1)},${Y.toFixed(1)})`,
          x: 0,
          y: -2,
          'text-anchor': 'middle',
          class: 'bit2',
          'fill-opacity': '0',
        },
        streakG,
      )
      t.style.color = rc()
      t.textContent = Math.random() < 0.5 ? '0' : '1'
      list.push({ el: t, d, i: list.length, lit: 0, shown: 0, hot: false })
    }
    SLOTS[key] = { list, L, from: g0.from }
  }

  const tagEls: Record<string, SVGRectElement> = {},
    tagGs: Record<string, SVGGElement> = {}
  for (const n of cfg.nodes) {
    if (n.big) continue
    const a = 0.7,
      ko = /[가-힣]/.test(n.label)
    const w = [...n.label].reduce((s, ch) => s + (/[가-힣]/.test(ch) ? 13.5 : ch === ' ' ? 4 : 8.2), 0) + 30
    const k = 1.2
    let [bx0, by0] = iso(n.x + a, n.y + a)
    by0 -= 9
    const g = el('g', { transform: `matrix(${k},0,0,${k},${(bx0 - (w * k) / 2).toFixed(1)},${by0.toFixed(1)})` }, tagsG)
    el('title', {}, g).textContent = n.sub
    const r = el('rect', { x: 0, y: 0, width: w, height: 22, rx: 3, fill: '#ffffff', stroke: '#e3dcff', 'stroke-width': 1.2 }, g)
    el('rect', { x: 9, y: 8, width: 6, height: 6, fill: n.color || '#6c47ff' }, g)
    const tx = el('text', { x: 21, y: 15.5, class: ko ? 'tagk' : 'tagl' }, g)
    tx.textContent = n.label
    tagEls[n.id] = r
    tagGs[n.id] = g
    const fit = () => {
      const len = tx.getComputedTextLength ? tx.getComputedTextLength() : 0
      if (!len) return
      const w2 = 21 + len + 9
      r.setAttribute('width', w2.toFixed(1))
      g.setAttribute('transform', `matrix(${k},0,0,${k},${(bx0 - (w2 * k) / 2).toFixed(1)},${by0.toFixed(1)})`)
    }
    fit()
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit)
  }

  const pinG = el('g', {}, hud),
    haloG = el('g', {}, rippleG),
    haloFG = el('g', {}, frontG)
  const showPin = (i: number) => {
    pinG.innerHTML = ''
    haloG.innerHTML = ''
    haloFG.innerHTML = ''
    const f = cfg.flows[i]
    ;(PIN_AT[f.chip] || []).forEach((id, k) => {
      const nd = NODE[id]
      if (!nd) return
      const HR = nd.big ? 62 : 58,
        [hx, hy] = iso(nd.x, nd.y, 0.09)
      el(
        'ellipse',
        { rx: HR, ry: HR / 2, class: 'halo-ring' },
        el('g', { transform: `translate(${hx.toFixed(1)},${hy.toFixed(1)})` }, haloG),
      )
      const wr = el('g', { class: 'halo-ring front' }, el('g', { transform: `translate(${hx.toFixed(1)},${hy.toFixed(1)})` }, haloFG))
      el('ellipse', { rx: HR, ry: HR / 2, fill: 'none', stroke: 'none' }, wr)
      el('path', { d: `M${-HR} 0A${HR} ${HR / 2} 0 0 0 ${HR} 0`, class: 'halo-arc' }, wr)
      const top = iso(nd.x, nd.y, nd.big ? 1.4 : 1.3),
        [X, Y] = iso(nd.x, nd.y, nd.big ? 2.4 : 2.45),
        beamH = Math.max(6, top[1] - Y - 30)
      const w = el('g', { transform: `translate(${X.toFixed(1)},${Y.toFixed(1)})` }, pinG)
      const beam = el('g', { class: 'pin-beam' }, w)
      el('polygon', { points: `-7,30 7,30 26,${30 + beamH} -26,${30 + beamH}`, fill: 'url(#pfPinBeam)' }, beam)
      el('line', { x1: 0, y1: 30, x2: 0, y2: 30 + beamH, class: 'pin-core' }, beam)
      const card = el('g', { class: 'pin-card' }, w)
      card.style.animationDelay = `${k * 90}ms, ${550 + k * 90}ms`
      // 좌우 안쪽 여백(PAD)을 같게: 폭 = PAD + 아이콘 24 + 간격 10 + 글자 실측 + PAD
      const PAD = 22,
        GAP = 10,
        H = 54
      let W = PAD * 2 + 24 + GAP + [...f.chip].length * 25.5,
        x0 = -W / 2
      const glow = el('rect', { y: -H / 2 + 16, height: H, rx: 27, fill: '#6c47ff', opacity: '.55', filter: 'url(#pfBlur)' }, card)
      el('path', { d: `M-10 ${H / 2 - 2}L0 ${H / 2 + 11}L10 ${H / 2 - 2}z`, fill: '#5a4cf0' }, card)
      const body = el('rect', { y: -H / 2, height: H, rx: 27, fill: 'url(#pfPinFill)', class: 'pin-body2' }, card)
      const shine = el('rect', { y: -H / 2 + 3, height: H / 2 - 3, rx: 24, fill: '#fff', opacity: '.16' }, card)
      const ic = el('g', {}, card)
      el('path', { d: ICON[f.chip], transform: 'translate(-12,-12)', class: 'pin-ic' }, ic)
      const label = el('text', { y: 9.5, class: 'pin-t' }, card)
      label.textContent = f.chip
      const layout = () => {
        const len = label.getComputedTextLength ? label.getComputedTextLength() : 0
        // 글자 끝 글자 사이 간격(-0.01em)과 글꼴 여백 때문에 실제 오른쪽이 1.5쯤 좁게 보여 보정한다
        if (len) W = PAD * 2 + 24 + GAP + len + 1.5
        x0 = -W / 2
        glow.setAttribute('x', String(x0 + 8))
        glow.setAttribute('width', String(W - 16))
        body.setAttribute('x', String(x0))
        body.setAttribute('width', String(W))
        shine.setAttribute('x', String(x0 + 3))
        shine.setAttribute('width', String(W - 6))
        ic.setAttribute('transform', `translate(${x0 + PAD + 12},0)`)
        label.setAttribute('x', String(x0 + PAD + 24 + GAP))
      }
      layout()
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout)
    })
  }

  const packets: Packet[] = []
  const spawn = (route: string[], kind: Packet['kind'] = 'flow') => {
    if (route[0] === 'core') ACT.core = performance.now()
    packets.push({ route, seg: 0, t: 0, kind, speed: kind === 'flow' ? cfg.packetSpeed : 3.2 })
  }
  const arrive = (to: string, from: string) => {
    if (to === 'core' || from === 'core') ACT.core = performance.now()
  }

  let flowIdx = -1,
    flowStart = 0,
    timers: ReturnType<typeof setTimeout>[] = [],
    activeIds = new Set(cfg.nodes.map((n) => n.id)),
    activeEdges = new Set<string>()
  const applyActive = () => {
    for (const id in tagGs) tagGs[id].classList.toggle('dim', !activeIds.has(id))
  }
  function startFlow(i: number, now: number) {
    flowIdx = i
    flowStart = now
    const f = cfg.flows[i],
      on = new Set<string>(),
      ids = new Set<string>()
    f.go.forEach(([, r]) =>
      r.forEach((id, j) => {
        ids.add(id)
        if (j) on.add(ek(r[j - 1], id))
      }),
    )
    for (const k in edgeGs) edgeGs[k].classList.toggle('dim', !on.has(k))
    for (const k in tagEls) tagEls[k].setAttribute('stroke', ids.has(k) ? '#6c47ff' : '#e3dcff')
    activeIds = ids
    activeEdges = on
    applyActive()
    showPin(i)
    timers.forEach(clearTimeout)
    timers = f.go.map(([d, r]) => setTimeout(() => spawn(r), d))
    if (NODE.mon && f.chip === '채점') {
      timers.push(
        setTimeout(() => {
          activeIds.add('mon')
          applyActive()
          spawn(['mon', 'core'], 'mon')
        }, 500),
      )
      timers.push(setTimeout(() => spawn(['core', 'mon'], 'mon'), 1500))
      timers.push(
        setTimeout(() => {
          activeIds.delete('mon')
          applyActive()
        }, 2500),
      )
    }
  }

  const CSC = 0.72 /* 코어는 72% */
  const nodeShadow = (n: Node) => {
    const a = n.big ? 1.5 * CSC : 0.75
    return `<polygon points="${P([iso(n.x - a + 0.3, n.y - a + 0.2), iso(n.x + a + 0.3, n.y - a + 0.2), iso(n.x + a + 0.3, n.y + a + 0.2), iso(n.x - a + 0.3, n.y + a + 0.2)])}" fill="#3b2a80" opacity=".12" filter="url(#pfBlur)"/>`
  }
  shadowG.innerHTML = cfg.nodes.map(nodeShadow).join('')

  let entStart = -1
  const core = NODE.core,
    ENT = 560,
    entDelay = (n: Node) => Math.hypot(n.x - core.x, n.y - core.y) * 55
  const easeOut = (k: number) => 1 - Math.pow(1 - k, 3)
  const frozen: Record<string, string> = {},
    fade: Record<string, number> = {}

  /* 노드마다 <g> 를 한 번만 만든다. 매 프레임 바뀐 것(모델 문자열, 투명도, 위치, 채도)만 DOM 에 쓴다. */
  const setAttr = (e: Element, k: string, v: string) => {
    if (e.getAttribute(k) !== v) e.setAttribute(k, v)
  }
  const nodeViews = [...cfg.nodes]
    .sort((p, q) => p.x + p.y - (q.x + q.y))
    .map((n) => {
      const outer = el('g', {}, dyn),
        body = el('g', {}, outer)
      const [px, py] = iso(n.x, n.y)
      body.setAttribute(
        'transform',
        `translate(${px.toFixed(1)},${py.toFixed(1)}) scale(${n.big ? CSC : 1}) translate(${(-px).toFixed(1)},${(-py).toFixed(1)})`,
      )
      return { n, outer, body, html: '' }
    })
  const padViews = cfg.nodes
    .filter((n) => !n.big)
    .map((n) => {
      const g = el('g', {}, padsG)
      g.innerHTML = padRaw(n.x, n.y, 0.7, n.color)
      return { n, g }
    })
  const padOf = new Map(padViews.map((p) => [p.n.id, p.g]))

  function draw(time: number) {
    const t = time / 1000
    for (const v of nodeViews) {
      const n = v.n,
        on = activeIds.has(n.id)
      const s = on ? MODELS[n.model](n, t) : (frozen[n.id] ||= MODELS[n.model](n, 0))
      if (s !== v.html) {
        v.body.innerHTML = s
        v.html = s
      }
      fade[n.id] = (fade[n.id] ?? 1) + ((on ? 1 : 0.38) - (fade[n.id] ?? 1)) * 0.1 /* 쉬는 오브젝트는 흐리게 */
      let e = 1
      if (entStart >= 0) e = easeOut(Math.max(0, Math.min(1, (time - entStart - entDelay(n)) / ENT)))
      const op = (fade[n.id] * e).toFixed(3),
        tr = `translate(0,${((1 - e) * -40).toFixed(1)})`
      const sat = Math.max(0, Math.min(1, (fade[n.id] - 0.38) / 0.62)),
        fx = sat < 0.98 ? `filter:saturate(${(0.35 + 0.65 * sat).toFixed(2)})` : ''
      for (const g of [v.outer, padOf.get(n.id)]) {
        if (!g) continue
        setAttr(g, 'opacity', op)
        setAttr(g, 'transform', tr)
        if (fx) setAttr(g, 'style', fx)
        else if (g.hasAttribute('style')) g.removeAttribute('style')
      }
    }
    for (const key in SLOTS) for (const sl of SLOTS[key].list) sl.lit = 0
    for (const k of packets) {
      const a = k.route[k.seg],
        b = k.route[k.seg + 1],
        S = SLOTS[ek(a, b)]
      const isMon = k.kind === 'mon'
      if (!S || !(isMon || (k.kind === 'flow' && activeEdges.has(ek(a, b))))) continue
      const fwd = S.from === a,
        head = (fwd ? k.t : 1 - k.t) * S.L,
        fl = k.kind === 'flow',
        trail = fl ? 3.6 : 1.8,
        str = fl ? 1 : 0.45
      for (const sl of S.list) {
        const dist = fwd ? head - sl.d : sl.d - head
        if (dist < -0.05 || dist > trail) continue
        const v = str * Math.pow(1 - Math.max(0, dist) / trail, 0.6)
        if (v > sl.lit) sl.lit = v /* 꼬리까지 덜 빨리 흐려지게 */
        if (dist < 0.6 && Math.random() < 0.4) sl.el.textContent = Math.random() < 0.5 ? '0' : '1'
      }
    }
    for (const key in SLOTS) {
      const base = activeEdges.has(key) || key === ek('core', 'mon') ? 0.001 : 0 /* 켜진 숫자만 */
      for (const sl of SLOTS[key].list) {
        const o = base ? Math.round(sl.lit * 20) / 20 : 0
        if (o !== sl.shown) {
          sl.el.setAttribute('fill-opacity', String(o))
          sl.shown = o
        }
        const hot = sl.lit > 0.62
        if (hot !== sl.hot) {
          sl.el.classList.toggle('hot', hot)
          sl.hot = hot
        }
        if (base && Math.random() < 0.01) sl.el.textContent = Math.random() < 0.5 ? '0' : '1'
        if (o > 0) {
          const pal = key === ek('core', 'mon') && !activeIds.has('mon') ? BITM : BITC,
            c = pal[(sl.i + Math.floor(time / 110)) % pal.length]
          if (c !== sl.col) {
            sl.el.style.color = c
            sl.col = c
          }
        }
      }
    }
  }
  function step(dt: number) {
    for (let i = packets.length - 1; i >= 0; i--) {
      const k = packets[i],
        a = k.route[k.seg],
        b = k.route[k.seg + 1]
      k.t += (dt * k.speed) / lenOf(pathOf(a, b))
      if (k.t >= 1) {
        arrive(b, a)
        k.seg++
        k.t = 0
        if (k.seg >= k.route.length - 1) packets.splice(i, 1)
      }
    }
  }

  let last = 0,
    raf = 0,
    running = false
  const ENT_TOTAL = 1100
  function frame(now: number) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    if (entStart < 0) {
      entStart = now
      edgesG.classList.add('enter')
      tagsG.classList.add('enter')
      hud.classList.add('enter')
    }
    const ready = now - entStart > ENT_TOTAL
    if (ready && (flowIdx < 0 || now - flowStart > cfg.flowMs)) startFlow((flowIdx + 1) % cfg.flows.length, now)
    step(dt)
    draw(now)
    raf = requestAnimationFrame(frame)
  }
  function play() {
    if (running) return
    running = true
    last = 0
    raf = requestAnimationFrame(frame)
  }
  function pause() {
    running = false
    cancelAnimationFrame(raf)
  }

  svg.classList.add('v2')
  edgesG.classList.add('fadein')
  tagsG.classList.add('fadein')
  hud.classList.add('fadein')
  if (reduce) {
    ;[edgesG, tagsG, hud].forEach((g) => g.classList.add('enter'))
    startFlow(0, 0)
    draw(0)
    return {
      stop() {
        timers.forEach(clearTimeout)
      },
    }
  }
  const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? play() : pause()))
  io.observe(svg)
  const vis = () => (document.hidden ? pause() : play())
  document.addEventListener('visibilitychange', vis)
  return {
    stop() {
      pause()
      io.disconnect()
      document.removeEventListener('visibilitychange', vis)
      timers.forEach(clearTimeout)
    },
  }
}
