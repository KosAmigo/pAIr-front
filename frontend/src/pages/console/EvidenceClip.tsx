// 이벤트 앞뒤 증거 구간 타임라인: 웹캠 사진을 시간순으로 훑어보고 크게 본다 (예전 기록에 휴대폰 사진이 있으면 함께 보인다).
// 사진은 로그인 헤더가 필요해 blob URL 로 받는다 (모달을 열면 구간 사진을 모두 받는다. 웹캠 최대 12장, 장당 약 14KB).
import { useRef, useState } from 'react'
import { ImageOff, Loader2 } from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { consoleApi, type ClipFrameView } from '../../consoleApi'
import { useBlobUrl } from '../../data/blobUrl'
import { useLoad } from '../../data/consoleSessions'
import { errorMessage, queryKeys } from '../../data/queryKeys'
import type { ClipStatus } from '../../consoleApi'
import { Button } from '../../components/ui'
import { Modal } from './common'
import { FaceOverlay, ShoulderOverlay, useImageArea } from './EvidenceOverlays'
import {
  approxLabel,
  boxToRect,
  nearestToEvent,
  offsetLabel,
  parseDetailBoxes,
  parseDetailFaces,
  parseDetailShoulders,
  pickBoxForFrame,
  pickFacesForFrame,
  pickShoulderForFrame,
  framesForEvent,
  sanitizeFaces,
  sanitizeShoulders,
  splitBySource,
  type PickedBox,
  type PickedFaces,
  type PickedShoulder,
} from './evidenceView'
import { Loading } from './Loading'

function useFrameImage(sessionId: number, eventId: number, frame: ClipFrameView) {
  const b = useBlobUrl(frame.deleted ? null : ['clip', sessionId, eventId, frame.id], () =>
    consoleApi.clipImageBlob(sessionId, eventId, frame.id),
  )
  return { url: b.url ?? undefined, error: errorMessage(b.error) ?? undefined }
}

function Thumb({
  sessionId,
  eventId,
  frame,
  selected,
  nearestId,
  onPick,
}: {
  sessionId: number
  eventId: number
  frame: ClipFrameView
  selected: boolean
  nearestId: number | null
  onPick: () => void
}) {
  const img = useFrameImage(sessionId, eventId, frame)
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={frame.deleted}
      aria-label={`${frame.source === 'PC_CAM' ? '웹캠' : '휴대폰'} ${offsetLabel(frame.offsetMs)} 사진`}
      className={cx(
        'w-24 shrink-0 overflow-hidden rounded-sm border text-[11px]',
        selected ? 'border-brand ring-2 ring-brand' : 'border-line',
        frame.deleted && 'cursor-not-allowed',
      )}
    >
      <span className="flex aspect-video items-center justify-center bg-panel-raised text-text-faint">
        {frame.deleted ? (
          <ImageOff size={14} aria-hidden />
        ) : img?.url ? (
          <img src={img.url} alt="" className="size-full object-cover" />
        ) : img?.error ? (
          <ImageOff size={14} aria-hidden />
        ) : (
          <Loader2 size={14} className="animate-spin" aria-hidden />
        )}
      </span>
      <span
        className={cx(
          'tnum block px-1 py-0.5 text-center font-mono',
          nearestId === frame.id ? 'font-semibold text-alert' : 'text-text-muted',
        )}
      >
        {offsetLabel(frame.offsetMs)}
      </span>
    </button>
  )
}

function Row({
  title,
  frames,
  ...rest
}: {
  title: string
  frames: ClipFrameView[]
  sessionId: number
  eventId: number
  selectedId: number | null
  nearestId: number | null
  onPick: (f: ClipFrameView) => void
}) {
  return (
    <div>
      <p className="mb-1 text-[13px] font-semibold text-text">
        {title} <span className="font-normal text-text-muted">{frames.length}장</span>
      </p>
      {frames.length === 0 ? (
        <p className="rounded-sm bg-panel-raised px-3 py-3 text-[13px] text-text-muted">이 채널의 사진이 없습니다.</p>
      ) : (
        <div className="flex flex-wrap gap-2 pb-1">
          {frames.map((f) => (
            <Thumb
              key={f.id}
              sessionId={rest.sessionId}
              eventId={rest.eventId}
              frame={f}
              selected={rest.selectedId === f.id}
              nearestId={rest.nearestId}
              onPick={() => rest.onPick(f)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/** 사진 위에 얹는 검출 박스. 사진 영역(object-contain 으로 그려진 실제 부분)에 맞춰 0~1 좌표를 환산한다. 원본 사진은 그대로 둔다 */
function BoxOverlay({ imgRef, picked, label }: { imgRef: React.RefObject<HTMLImageElement | null>; picked: PickedBox; label: string }) {
  const area = useImageArea(imgRef)
  if (!area) return null
  const { box, exact, deltaMs } = picked
  const r = boxToRect(box, area)
  // 선명: 이 사진 시각의 검출. 흐림(점선·낮은 불투명도): 가장 가까운 검출이지만 정확한 시각은 아님
  const text = exact ? `${label} ${Math.round(box.score * 100)}%` : `${label} ${approxLabel(deltaMs)}`
  return (
    <div className={cx('pointer-events-none absolute inset-0', !exact && 'opacity-60')} aria-hidden>
      <div
        className={cx('absolute rounded-[2px] border-2 border-alert shadow-[0_0_0_1px_rgba(0,0,0,0.6)]', !exact && 'border-dashed')}
        style={{ left: r.left, top: r.top, width: r.width, height: r.height }}
      >
        <span className="absolute left-0 top-0 -translate-y-full whitespace-nowrap bg-alert px-1 text-[11px] font-semibold leading-4 text-white">
          {text}
        </span>
      </div>
    </div>
  )
}

function Big({
  sessionId,
  eventId,
  frame,
  box,
  boxLabel,
  faces,
  shoulder,
}: {
  sessionId: number
  eventId: number
  frame: ClipFrameView
  box: PickedBox | null
  boxLabel: string
  faces: PickedFaces | null
  shoulder: PickedShoulder | null
}) {
  const img = useFrameImage(sessionId, eventId, frame)
  const imgRef = useRef<HTMLImageElement>(null)
  if (img?.url)
    return (
      <div className="relative w-full">
        <img
          ref={imgRef}
          src={img.url}
          alt={`${offsetLabel(frame.offsetMs)} 사진`}
          className="block max-h-[65vh] w-full rounded-md object-contain"
        />
        {box && <BoxOverlay imgRef={imgRef} picked={box} label={boxLabel} />}
        {faces && <FaceOverlay imgRef={imgRef} picked={faces} />}
        {shoulder && <ShoulderOverlay imgRef={imgRef} picked={shoulder} />}
      </div>
    )
  return (
    <span className="flex aspect-video w-full items-center justify-center rounded-md bg-panel-raised text-[13px] text-text-muted">
      {img?.error ? `사진을 불러오지 못했습니다 (${img.error})` : <Loader2 size={22} className="animate-spin text-brand" aria-hidden />}
    </span>
  )
}

/** 사진이 없을 때 이유. 서버 추론 회차는 이벤트 뒤 몇 초가 지나야 사진이 만들어진다 (status) */
function emptyClipText(status: ClipStatus | undefined, availableAt?: string | null): string {
  if (status === 'PENDING')
    return `사진을 준비하는 중입니다.${availableAt ? ` ${new Date(availableAt).toLocaleTimeString('ko-KR', { hour12: false })} 이후에 다시 열어 주세요.` : ' 잠시 뒤에 다시 열어 주세요.'}`
  if (status === 'EXPIRED') return '보관 기간이 지나 사진이 삭제되었습니다.'
  return '저장된 증거 구간이 없습니다.'
}

/** 증거 구간 보기 (이벤트 앞 8초·뒤 4초). 확정/기각은 이벤트 카드에서 한다 */
export function EvidenceClipModal({
  sessionId,
  eventId,
  title,
  detail,
  startedAt,
  source,
  onClose,
}: {
  sessionId: number
  eventId: number
  title: string
  /** 이벤트 detail(JSON 문자열). 추론 서버가 보낸 boxes 가 있으면 사진 위에 그린다 */ detail?: string | null
  /** 이벤트 시작 시각(ISO) */ startedAt?: string
  /** 이벤트 출처. PHONE_CAM 이면 휴대폰 사진만 보인다 */ source?: string
  onClose: () => void
}) {
  const clip = useLoad(queryKeys.consoleEventClip(sessionId, eventId), () => consoleApi.eventClip(sessionId, eventId))
  const [picked, setPicked] = useState<ClipFrameView | null>(null)
  const frames = framesForEvent(clip.data?.frames ?? [], source)
  const phoneOnly = source === 'PHONE_CAM'
  const { pc, phone } = splitBySource(frames)
  const nearest = nearestToEvent(frames)
  const current = picked ?? nearest
  const [showBoxes, setShowBoxes] = useState(true)
  const [showApprox, setShowApprox] = useState(true)
  const boxes = clip.data?.boxes ?? parseDetailBoxes(detail)
  const startedAtMs = clip.data?.startedAtMs ?? (startedAt ? Date.parse(startedAt) : undefined)
  const found = current && showBoxes ? pickBoxForFrame(boxes, startedAtMs, current.offsetMs) : null
  const currentBox = found && (found.exact || showApprox) ? found : null
  // 얼굴·어깨는 웹캠 사진에만 그린다(휴대폰 사진에는 얼굴 검출이 없다). 흐린 표시는 물체 박스와 같은 체크박스로 끈다
  const faces = clip.data?.faces ? sanitizeFaces(clip.data.faces) : parseDetailFaces(detail)
  const shoulders = clip.data?.shoulders ? sanitizeShoulders(clip.data.shoulders) : parseDetailShoulders(detail)
  const onPcFrame = current?.source === 'PC_CAM'
  const keep = <T extends { exact: boolean }>(p: T | null): T | null => (p && (p.exact || showApprox) ? p : null)
  const currentFaces = current && showBoxes && onPcFrame ? keep(pickFacesForFrame(faces, startedAtMs, current.offsetMs)) : null
  const currentShoulder = current && showBoxes && onPcFrame ? keep(pickShoulderForFrame(shoulders, startedAtMs, current.offsetMs)) : null
  const hasOverlay = boxes.length > 0 || faces.length > 0 || shoulders.length > 0
  const allDeleted = frames.length > 0 && frames.every((f) => f.deleted)
  return (
    <Modal title={`${title} 증거 구간`} onClose={onClose} actions={null} size="wide">
      {clip.error && <ErrorState compact message={clip.error} onRetry={clip.reload} />}
      {clip.loading && <Loading text="증거 구간을 불러오는 중" className="py-8" />}
      {clip.data && frames.length === 0 && (
        <p className="py-6 text-center text-[14px]">{emptyClipText(clip.data.status, clip.data.availableAt)}</p>
      )}
      {clip.data?.status === 'PENDING' && (
        <Button size="sm" variant="secondary" onClick={clip.reload}>
          다시 불러오기
        </Button>
      )}
      {allDeleted && <p className="rounded-sm bg-panel-raised px-3 py-2 text-[13px]">보관 기간이 지나 사진이 삭제되었습니다.</p>}
      {frames.length > 0 && (
        // 넓은 화면: 왼쪽 큰 사진, 오른쪽 설명·사진 줄. 좁으면 위아래로 쌓는다
        <div className="grid gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            {hasOverlay && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-text">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showBoxes} onChange={(e) => setShowBoxes(e.target.checked)} />
                  검출 표시
                </label>
                <label className={cx('flex items-center gap-2', !showBoxes && 'text-text-faint')}>
                  <input type="checkbox" checked={showApprox} disabled={!showBoxes} onChange={(e) => setShowApprox(e.target.checked)} />
                  가까운 검출도 흐리게 표시 (정확한 시각 아님)
                </label>
              </div>
            )}
            {current && !current.deleted && (
              <Big
                sessionId={sessionId}
                eventId={eventId}
                frame={current}
                box={currentBox}
                boxLabel={title}
                faces={currentFaces}
                shoulder={currentShoulder}
              />
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <p className="text-[12px] text-text-muted">
              0초가 이벤트가 감지된 시각이고, 붉은 글씨가 그 시각에 가장 가까운 사진입니다. 앞 8초·뒤 4초 안의 사진만 보관합니다.
            </p>
            {!phoneOnly && (
              <Row
                title="웹캠"
                frames={pc}
                sessionId={sessionId}
                eventId={eventId}
                selectedId={current?.id ?? null}
                nearestId={nearest?.id ?? null}
                onPick={setPicked}
              />
            )}
            {/* 서버 추론 회차는 휴대폰 사진도 이벤트 구간에 함께 보관한다. 영상이 아니라 이벤트 앞뒤 사진만 볼 수 있다 */}
            {phone.length > 0 && (
              <Row
                title="휴대폰"
                frames={phone}
                sessionId={sessionId}
                eventId={eventId}
                selectedId={current?.id ?? null}
                nearestId={nearest?.id ?? null}
                onPick={setPicked}
              />
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
