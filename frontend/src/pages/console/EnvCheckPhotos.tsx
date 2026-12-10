// 콘솔: 웹캠 채널은 응시자가 환경 점검에서 찍은 귀·손목 사진, 휴대폰 채널은 휴대폰 점검을 통과하지 못하고 저장했을 때 서버가 남긴 휴대폰 화면.
// 이어폰·스마트워치는 웹캠 점검에서 자동으로 분석하지 않고 감독관이 이 사진으로 확인한다.
// 사진은 로그인 헤더가 필요해 blob URL 로 받는다 (최대 4장).
import { useState } from 'react'
import { ImageOff, Loader2 } from 'lucide-react'
import { ErrorState } from '../../components/ErrorState'
import { consoleApi, type EnvCheckPhotoView } from '../../consoleApi'
import { useBlobUrl } from '../../data/blobUrl'
import { useLoad } from '../../data/consoleSessions'
import { queryKeys } from '../../data/queryKeys'
import type { EnvChannel } from '../../proctor/check/envCheckSummary'
import { Modal } from './common'
import { fmtTime } from './format'

const STAGE_LABEL: Record<EnvCheckPhotoView['stage'], string> = {
  EAR_LEFT: '왼쪽 귀',
  EAR_RIGHT: '오른쪽 귀',
  WRIST: '손목',
  PHONE_SETUP: '휴대폰 점검 미통과',
}
/** 채널별로 보여 줄 사진 단계(보여 주는 순서). 귀·손목은 웹캠으로 찍고, 휴대폰 점검 미통과 사진은 휴대폰 화면이다 */
const CHANNEL_STAGES: Record<EnvChannel, EnvCheckPhotoView['stage'][]> = {
  webcam: ['EAR_LEFT', 'EAR_RIGHT', 'WRIST'],
  phone: ['PHONE_SETUP'],
}
const CHANNEL_HINT: Record<EnvChannel, string> = {
  webcam: '이어폰·스마트워치는 웹캠 점검에서 자동으로 찾지 않습니다. 이 사진으로 직접 확인해 주세요.',
  phone: '휴대폰 점검을 통과하지 못하고 입장했다면 그때의 휴대폰 화면이 여기에 있습니다.',
}
const CHANNEL_EMPTY: Record<EnvChannel, string> = {
  webcam: '올라온 웹캠 점검 사진이 없습니다.',
  phone: '남은 휴대폰 점검 사진이 없습니다. 휴대폰 점검을 통과했거나 사진이 올라오지 않았습니다.',
}

function usePhotoUrl(sessionId: number, photo: EnvCheckPhotoView) {
  // 다시 찍은 사진은 같은 번호라서 찍은 시각을 키에 넣어 다시 받는다
  const b = useBlobUrl(photo.deleted ? null : ['env-photo', sessionId, photo.id, photo.capturedAt], () =>
    consoleApi.envCheckPhotoBlob(sessionId, photo.id),
  )
  return { url: b.url ?? undefined, error: b.error != null }
}

function PhotoTile({ sessionId, photo, onOpen }: { sessionId: number; photo: EnvCheckPhotoView; onOpen: (url: string) => void }) {
  const img = usePhotoUrl(sessionId, photo)
  const label = STAGE_LABEL[photo.stage]
  return (
    <figure className="w-32">
      <button
        type="button"
        disabled={!img?.url}
        onClick={() => img?.url && onOpen(img.url)}
        aria-label={`${label} 사진 크게 보기`}
        className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-sm border border-line bg-panel-raised text-text-faint disabled:cursor-default"
      >
        {photo.deleted || img?.error ? (
          <ImageOff size={16} aria-hidden />
        ) : img?.url ? (
          <img src={img.url} alt={`${label} 사진`} className="size-full object-cover" />
        ) : (
          <Loader2 size={16} className="animate-spin" aria-hidden />
        )}
      </button>
      <figcaption className="mt-1 text-[12px] text-text-muted">
        <span className="font-semibold text-text">{label}</span> · {photo.deleted ? '보관 기간이 지나 삭제됨' : fmtTime(photo.capturedAt)}
      </figcaption>
    </figure>
  )
}

/** channel 의 점검 사진만 보여 준다 (사진 목록은 두 채널이 같은 조회를 나눠 쓴다) */
export default function EnvCheckPhotos({
  sessionId,
  participantId,
  channel,
  pollMs,
}: {
  sessionId: number
  participantId: number
  channel: EnvChannel
  pollMs?: number
}) {
  const photos = useLoad(
    queryKeys.consoleEnvPhotos(sessionId, participantId),
    () => consoleApi.envCheckPhotos(sessionId, participantId),
    pollMs,
  )
  const [big, setBig] = useState<string | null>(null)
  const stages = CHANNEL_STAGES[channel]
  const list = (photos.data ?? []).filter((p) => stages.includes(p.stage)).sort((a, b) => stages.indexOf(a.stage) - stages.indexOf(b.stage))

  return (
    <div className="mt-4 border-t border-line pt-3">
      <h4 className="text-[13px] font-semibold text-text">점검 사진</h4>
      <p className="mt-0.5 text-[12px] text-text-faint">{CHANNEL_HINT[channel]}</p>
      {photos.error && !photos.data ? (
        <ErrorState compact message={photos.error} onRetry={photos.reload} className="mt-2" />
      ) : list.length === 0 ? (
        <p className="mt-2 text-[13px] text-text-muted">{photos.loading ? '불러오는 중' : CHANNEL_EMPTY[channel]}</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-3">
          {list.map((p) => (
            <PhotoTile key={p.id} sessionId={sessionId} photo={p} onOpen={setBig} />
          ))}
        </div>
      )}
      {big && (
        <Modal title="점검 사진" onClose={() => setBig(null)} actions={null}>
          <img src={big} alt="점검 사진 크게 보기" className="max-h-[70vh] w-full object-contain" />
        </Modal>
      )}
    </div>
  )
}
