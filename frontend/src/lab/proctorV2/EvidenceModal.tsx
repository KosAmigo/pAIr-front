// 실시간 영상·화면 공유는 비용 때문에 쓰지 않는다. 감독관이 보는 것은 응시자 PC가 이미 올리는 증거뿐이다:
// 사건이 열린 순간의 사진 한 장(camHub 의 open 스냅샷)과, 약 5초 뒤 올라오는 앞 8초·뒤 4초 웹캠 사진 묶음(evidenceRecorder).
import { CLIP_AFTER_MS, CLIP_BEFORE_MS, CLIP_UPLOAD_DELAY_MS } from '../../proctor/core/frameRing.ts'

export interface EvidenceTarget {
  name: string
  label: string
  /** 사건 시작 시각 (시뮬레이션 ms) */
  startedAt: number
}

interface Props {
  target: EvidenceTarget
  /** 지금 시각 (시뮬레이션 ms) */
  t: number
  onClose: () => void
}

const FRAME_STEP_MS = 1000
const FRAME_OFFSETS = Array.from({ length: (CLIP_BEFORE_MS + CLIP_AFTER_MS) / FRAME_STEP_MS }, (_, i) => i * FRAME_STEP_MS - CLIP_BEFORE_MS)

export function EvidenceModal({ target, t, onClose }: Props) {
  const since = t - target.startedAt
  const clipIn = Math.ceil((CLIP_UPLOAD_DELAY_MS - since) / 1000)
  return (
    <div
      role="dialog"
      aria-modal
      aria-label={`${target.name} 증거 사진`}
      className="fixed inset-0 z-20 flex items-center justify-center bg-black/60"
      onClick={onClose}
    >
      <div className="w-[680px] rounded-xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <p className="font-bold">
          {target.name} · 증거 사진 <span className="font-normal text-rose-700">({target.label})</span>
        </p>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
          <figure>
            <div className="flex aspect-video items-center justify-center rounded bg-slate-800 text-sm text-slate-300">
              웹캠 사진 자리 (사건이 열린 순간)
            </div>
            <figcaption className="mt-1 text-xs text-slate-500">사건 시작 뒤 바로 올라온 사진 1장</figcaption>
          </figure>
          <div className="text-xs text-slate-600">
            <p className="font-semibold text-slate-800">
              앞 {CLIP_BEFORE_MS / 1000}초 · 뒤 {CLIP_AFTER_MS / 1000}초 사진 묶음
            </p>
            {clipIn > 0 ? (
              <p className="mt-2 text-amber-700">
                약 {clipIn}초 뒤 올라옵니다 (뒤 {CLIP_AFTER_MS / 1000}초를 모은 다음 한 번에 전송)
              </p>
            ) : (
              <ol className="mt-2 grid grid-cols-6 gap-1">
                {FRAME_OFFSETS.map((off) => (
                  <li
                    key={off}
                    className={`flex aspect-square items-center justify-center rounded text-[10px] ${off === 0 ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-600'}`}
                  >
                    {off === 0 ? '시작' : `${off > 0 ? '+' : ''}${off / 1000}초`}
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-slate-500">실시간 영상·화면 공유는 비용 때문에 쓰지 않습니다. 사진은 사건이 날 때만 올라옵니다.</p>
          </div>
        </div>
        <button className="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium" onClick={onClose}>
          닫기 (바깥 클릭)
        </button>
      </div>
    </div>
  )
}
