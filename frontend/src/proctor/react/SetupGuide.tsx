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

/** 귀: 고개를 좌우로 끝까지 돌려 귀가 보이게 (이어폰 없이) */
const ears = (
  <svg viewBox="0 0 160 100" className="h-auto w-full">
    {[
      { cx: 42, flip: -1, label: '내 왼쪽' },
      { cx: 118, flip: 1, label: '내 오른쪽' },
    ].map((h) => (
      <g key={h.label}>
        <ellipse cx={h.cx} cy="46" rx="17" ry="21" className={SOFT} />
        <ellipse cx={h.cx + h.flip * 17} cy="48" rx="4.5" ry="7" className={KEY} />
        <circle cx={h.cx - h.flip * 5} cy="42" r="1.6" className="fill-text-muted" />
        <path d={`M${h.cx + h.flip * 24} 20 Q${h.cx + h.flip * 38} 28 ${h.cx + h.flip * 32} 40`} className="fill-none stroke-brand stroke-[1.5]" />
        <path d={`M${h.cx + h.flip * 32} 40 l${-h.flip * 4} -5 m${h.flip * 4} 5 l${h.flip * 5} -3`} className="fill-none stroke-brand stroke-[1.5]" />
        <text x={h.cx} y="88" textAnchor="middle" className="fill-text-muted text-[9px]">
          {h.label}
        </text>
      </g>
    ))}
  </svg>
)

/** 손목: 소매를 걷고 두 손바닥·손목을 카메라 쪽으로 */
const hand = (x: number) => (
  <g key={x}>
    <rect x={x - 9} y="26" width="18" height="22" rx="5" className={SOFT} />
    {[-9, -3, 3, 9].map((d, i) => (
      <rect key={d} x={x + d - 2.2} y={i === 1 || i === 2 ? 10 : 14} width="4.4" height={i === 1 || i === 2 ? 20 : 18} rx="2.2" className={SOFT} />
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

/** 위에서 본 책상: 휴대폰은 가로로 눕혀 두 손·키보드·마우스·모니터가 한 화면에 */
const phone = (
  <svg viewBox="0 0 160 100" className="h-auto w-full">
    <rect x="4" y="4" width="152" height="92" rx="4" className={LINE} />
    <rect x="52" y="9" width="56" height="5" rx="1.5" className={SOFT} />
    <rect x="54" y="42" width="52" height="16" rx="2" className={SOFT} />
    <rect x="112" y="44" width="9" height="13" rx="4.5" className={SOFT} />
    <ellipse cx="68" cy="50" rx="8" ry="5.5" className={KEY} />
    <ellipse cx="94" cy="50" rx="8" ry="5.5" className={KEY} />
    <polygon points="32,76 154,18 154,70" className="fill-brand/10 stroke-brand/50 stroke-[1] [stroke-dasharray:3_2]" />
    <rect x="8" y="68" width="26" height="14" rx="2.5" className="fill-panel stroke-brand stroke-[1.8]" />
    <circle cx="31" cy="75" r="2" className="fill-brand" />
    <text x="21" y="92" textAnchor="middle" className="fill-brand text-[8px] font-semibold">
      가로
    </text>
  </svg>
)

const EXAMPLES: Example[] = [
  { id: 'posture', title: '자세·조명', caption: '화면을 정면으로 보고 얼굴이 가운데, 어깨까지 보이게. 얼굴이 밝게 나오게 합니다.', alt: '카메라 화면 가운데에 얼굴과 어깨가 보이는 예시 그림', art: posture },
  { id: 'ears', title: '귀', caption: '이어폰을 빼고 고개를 좌우로 끝까지 돌려 양쪽 귀가 보이게 합니다.', alt: '고개를 왼쪽과 오른쪽으로 돌려 귀를 보여 주는 예시 그림', art: ears },
  { id: 'wrist', title: '손목', caption: '소매를 걷고 스마트워치를 풀어 양 손목과 손바닥을 보여 줍니다.', alt: '소매를 걷고 양 손목과 손바닥을 보여 주는 예시 그림', art: wrist },
  { id: 'phone', title: '휴대폰 캠', caption: '휴대폰은 가로로 눕혀 세워 두 손·키보드·마우스·모니터가 한 화면에 보이게 합니다.', alt: '책상을 위에서 본 그림: 가로로 놓은 휴대폰이 두 손과 키보드를 비추는 예시', art: phone },
]

/** 점검 화면 위에 두는 설정 예시. 접어 둘 수 있다 */
export function SetupGuide() {
  return (
    <details open className="rounded-xl border border-line bg-panel p-3" data-testid="setup-guide">
      <summary className="cursor-pointer text-[14px] font-semibold text-text">이렇게 맞춰 주세요 (예시 그림)</summary>
      <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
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
    </details>
  )
}
