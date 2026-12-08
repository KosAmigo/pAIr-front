// 응시 환경 점검에서 보여 주는 "이렇게 맞춰 주세요" 예시 그림 (웹캠 자세·귀·손목·휴대폰 가로 거치).
// 실제 사진이 아니라 위치 관계만 그린 도식이다. 색은 테마 토큰을 써서 밝은/어두운 화면 모두에서 읽힌다.
import type { ReactNode } from 'react'

const LINE = 'fill-none stroke-text-muted stroke-[1.5]'
const SOFT = 'fill-panel-raised stroke-line-strong stroke-[1.2]'
const KEY = 'fill-brand/25 stroke-brand stroke-[1.5]'

type Example = { id: string; title: string; caption: string; alt: string; art: ReactNode }

/** 웹캠에 보이는 모습: 얼굴이 가운데, 어깨까지 보이게 */
const posture = (
  <svg viewBox="0 0 160 100" className="h-auto w-full">
    <rect x="8" y="6" width="144" height="88" rx="5" className={`${LINE} [stroke-dasharray:4_3]`} />
    <path d="M34 94 Q36 68 64 62 L96 62 Q124 68 126 94 Z" className={SOFT} />
    <rect x="72" y="52" width="16" height="12" rx="3" className={SOFT} />
    <ellipse cx="80" cy="38" rx="17" ry="21" className={KEY} />
    <circle cx="74" cy="35" r="1.6" className="fill-text-muted" />
    <circle cx="86" cy="35" r="1.6" className="fill-text-muted" />
    <path d="M74 45 Q80 49 86 45" className={LINE} />
    <circle cx="80" cy="8" r="2.6" className="fill-brand" />
  </svg>
)

/**
 * 귀: 얼굴을 좌우로 끝까지 돌려 반대쪽 귀가 보이게 (이어폰 없이).
 * 점검 화면의 내 카메라 미리보기는 거울처럼 좌우가 뒤집혀 있어서, 그림도 같은 기준(내 왼쪽 = 그림의 왼쪽)으로 그린다.
 * turn: 얼굴을 돌리는 쪽 (-1 내 왼쪽, 1 내 오른쪽). 이목구비는 그쪽으로 쏠리고, 귀는 반대편에 보인다.
 */
const ears = (
  <svg viewBox="0 0 160 100" className="h-auto w-full">
    {[
      { cx: 42, turn: -1, label: '내 왼쪽으로', sub: '오른쪽 귀 보임' },
      { cx: 118, turn: 1, label: '내 오른쪽으로', sub: '왼쪽 귀 보임' },
    ].map((h) => {
      const t = h.turn
      const at = (dx: number) => h.cx + t * dx
      return (
        <g key={h.label}>
          <ellipse cx={h.cx} cy="44" rx="17" ry="21" className={SOFT} />
          {/* 귀: 얼굴을 돌린 반대편에 보인다 */}
          <ellipse cx={at(-17)} cy="46" rx="4.5" ry="7" className={KEY} />
          {/* 이목구비: 돌리는 쪽으로 쏠린다 */}
          <circle cx={at(4)} cy="38" r="1.7" className="fill-text-muted" />
          <circle cx={at(12)} cy="38" r="1.7" className="fill-text-muted" />
          <path d={`M${at(16)} 42 l${t * 4} 6 l${-t * 4} 0`} className={LINE} />
          <path d={`M${at(5)} 55 Q${at(10)} 58 ${at(14)} 55`} className={LINE} />
          {/* 돌리는 방향: 머리 위를 가로질러 도는 호 (세로축 회전). 호의 끝이 돌리는 쪽이다 */}
          <path d={`M${at(-18)} 20 A18 7 0 0 ${t === 1 ? 1 : 0} ${at(18)} 20`} className="fill-none stroke-brand stroke-[1.5]" />
          <path d={`M${at(18)} 20 l-3.5 -4.5 M${at(18)} 20 l3.5 -4.5`} className="fill-none stroke-brand stroke-[1.5]" />
          <text x={h.cx} y="82" textAnchor="middle" className="fill-text-muted text-[8px]">
            {h.label}
          </text>
          <text x={h.cx} y="92" textAnchor="middle" className="fill-brand text-[8px] font-semibold">
            {h.sub}
          </text>
        </g>
      )
    })}
  </svg>
)

/** 손목: 소매를 걷고 두 손바닥·손목을 카메라 쪽으로 */
const hand = (x: number) => (
  <g key={x}>
    <rect x={x - 9} y="26" width="18" height="22" rx="5" className={SOFT} />
    {[-9, -3, 3, 9].map((d, i) => (
      <rect
        key={d}
        x={x + d - 2.2}
        y={i === 1 || i === 2 ? 10 : 14}
        width="4.4"
        height={i === 1 || i === 2 ? 20 : 18}
        rx="2.2"
        className={SOFT}
      />
    ))}
    <rect x={x - 6} y="48" width="12" height="22" className={KEY} />
    <rect x={x - 12} y="70" width="24" height="24" rx="3" className="fill-text-muted/20 stroke-line-strong stroke-[1.2]" />
  </g>
)
const wrist = (
  <svg viewBox="0 0 160 100" className="h-auto w-full">
    {hand(48)}
    {hand(112)}
    <text x="80" y="60" textAnchor="middle" className="fill-brand text-[8px] font-semibold">
      손목
    </text>
  </svg>
)

/** 휴대폰 가로 화면에 보여야 할 모습: 가운데 키보드, 오른쪽 마우스, 두 손이 키보드·마우스 위에 */
const KEY_ROWS = [72, 83, 94, 105, 116]
const phoneView = (
  <svg viewBox="0 34 320 146" className="h-auto w-full">
    <rect x="2" y="36" width="316" height="142" rx="6" className="fill-panel-raised stroke-brand stroke-[1.5]" />
    {/* 키보드 (모니터는 보이지 않아도 된다) */}
    <polygon points="26,64 222,58 228,126 20,134" className={SOFT} />
    {KEY_ROWS.map((y, i) => (
      <g key={y}>
        <line x1="34" y1={y} x2="170" y2={y - 1.2} className="stroke-line-strong stroke-[7] [stroke-dasharray:7_2]" />
        <line x1="182" y1={y - 1.2} x2="214" y2={y - 1.8} className="stroke-line-strong stroke-[7] [stroke-dasharray:6_2]" />
        {i === 4 && <line x1="62" y1={y + 1} x2="140" y2={y} className="stroke-brand/30 stroke-[7]" />}
      </g>
    ))}
    {/* 마우스 */}
    <ellipse cx="268" cy="102" rx="13" ry="19" className={SOFT} />
    <line x1="268" y1="84" x2="268" y2="98" className={LINE} />
    <text x="268" y="70" textAnchor="middle" className="fill-text-muted text-[9px]">
      마우스
    </text>
    {/* 두 손 (팔은 화면 아래에서 올라온다) */}
    <rect x="68" y="118" width="26" height="64" rx="6" className={KEY} />
    <rect x="62" y="92" width="38" height="22" rx="9" className={KEY} />
    {[0, 1, 2, 3].map((i) => (
      <rect key={i} x={64 + i * 9} y="80" width="7" height="16" rx="3.5" className={KEY} />
    ))}
    <rect x="256" y="124" width="24" height="58" rx="6" className={KEY} />
    <rect x="254" y="96" width="28" height="30" rx="11" className={KEY} />
    {[0, 1, 2].map((i) => (
      <rect key={i} x={257 + i * 8} y="84" width="6.5" height="16" rx="3.2" className={KEY} />
    ))}
    <text x="160" y="150" textAnchor="middle" className="fill-text-muted text-[9px]">
      키보드
    </text>
    <text x="160" y="166" textAnchor="middle" className="fill-brand text-[9px] font-semibold">
      두 손이 키보드·마우스 위에 보이게
    </text>
    <text x="12" y="52" className="fill-brand text-[8px] font-semibold">
      휴대폰 가로 화면
    </text>
  </svg>
)

/** 위에서 본 책상: 휴대폰은 가로로 눕혀 두 손·키보드·마우스가 촬영 범위 안에 */
const phone = (
  <svg viewBox="0 0 160 100" className="h-auto w-full">
    <rect x="4" y="4" width="152" height="92" rx="4" className={LINE} />
    {/* 위에서 본 책상: 응시자는 아래쪽에 앉고, 휴대폰은 책상 왼쪽 옆에서 오른쪽을 본다 (모니터는 범위에 없어도 된다) */}
    {/* 촬영 범위: 꼭짓점 (30,50) (154,4) (154,96). 아래 물건은 모두 이 삼각형 안에 있다 */}
    <polygon points="30,50 154,4 154,96" className="fill-brand/10 stroke-brand/50 stroke-[1] [stroke-dasharray:3_2]" />
    <rect x="88" y="48" width="44" height="12" rx="2" className={SOFT} />
    <ellipse cx="100" cy="54" rx="7" ry="4.5" className={KEY} />
    <ellipse cx="118" cy="54" rx="7" ry="4.5" className={KEY} />
    <text x="110" y="72" textAnchor="middle" className="fill-text-muted text-[6px]">
      키보드
    </text>
    <rect x="138" y="50" width="7" height="12" rx="3.5" className={SOFT} />
    <text x="141" y="72" textAnchor="middle" className="fill-text-muted text-[6px]">
      마우스
    </text>
    <ellipse cx="110" cy="88" rx="13" ry="5" className={SOFT} />
    <text x="110" y="90" textAnchor="middle" className="fill-text-muted text-[6px]">
      응시자
    </text>
    <rect x="4" y="43" width="26" height="14" rx="2.5" className="fill-panel stroke-brand stroke-[1.8]" />
    <circle cx="27" cy="50" r="2" className="fill-brand" />
    <text x="17" y="68" textAnchor="middle" className="fill-brand text-[8px] font-semibold">
      가로
    </text>
  </svg>
)

const EXAMPLES: Example[] = [
  {
    id: 'posture',
    title: '자세·조명',
    caption: '화면을 정면으로 보고 얼굴이 가운데, 어깨까지 보이게. 얼굴이 밝게 나오게 합니다.',
    alt: '카메라 화면 가운데에 얼굴과 어깨가 보이는 예시 그림',
    art: posture,
  },
  {
    id: 'ears',
    title: '귀',
    caption: '이어폰을 빼고 얼굴을 좌우로 끝까지 돌려 양쪽 귀가 한 번씩 보이게 합니다. 돌리는 쪽의 반대편 귀가 보입니다.',
    alt: '고개를 왼쪽과 오른쪽으로 돌려 귀를 보여 주는 예시 그림',
    art: ears,
  },
  {
    id: 'wrist',
    title: '손목',
    caption: '소매를 걷고 스마트워치를 풀어 양 손목과 손바닥을 보여 줍니다.',
    alt: '소매를 걷고 양 손목과 손바닥을 보여 주는 예시 그림',
    art: wrist,
  },
]

const PHONE_CAPTION =
  '휴대폰은 가로로 눕혀 책상 옆이나 앞쪽에 비스듬히 세웁니다. 왼쪽 그림처럼 키보드·마우스와 두 손이 한 화면에 모두 보여야 합니다(모니터는 보이지 않아도 됩니다). 책상 위의 이어폰·메모·음료 등은 치워 주세요.'

/** 점검 화면 위에 두는 설정 예시. 접어 둘 수 있다 */
export function SetupGuide() {
  return (
    <details open className="rounded-xl border border-line bg-panel p-3" data-testid="setup-guide">
      <summary className="cursor-pointer text-[14px] font-semibold text-text">이렇게 맞춰 주세요 (예시 그림)</summary>
      <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {EXAMPLES.map((e) => (
          <li key={e.id} className="flex min-w-0 flex-col gap-1.5">
            <div role="img" aria-label={e.alt} className="overflow-hidden rounded-lg border border-line bg-bg">
              {e.art}
            </div>
            <p className="text-[13px] font-semibold text-text">{e.title}</p>
            <p className="text-[12px] leading-5 break-keep text-text-muted">{e.caption}</p>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-col gap-1.5 border-t border-line pt-3" data-testid="setup-guide-phone">
        <p className="text-[13px] font-semibold text-text">휴대폰 캠 (가로)</p>
        <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div
            role="img"
            aria-label="휴대폰 가로 화면: 가운데 키보드, 오른쪽 마우스, 두 손이 키보드와 마우스 위에 보이는 예시 그림"
            className="overflow-hidden rounded-lg border border-line bg-bg"
          >
            {phoneView}
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <div
              role="img"
              aria-label="책상을 위에서 본 그림: 가로로 놓은 휴대폰이 두 손과 키보드를 비추는 예시"
              className="overflow-hidden rounded-lg border border-line bg-bg"
            >
              {phone}
            </div>
            <p className="text-[12px] leading-5 break-keep text-text-muted">{PHONE_CAPTION}</p>
          </div>
        </div>
      </div>
    </details>
  )
}
