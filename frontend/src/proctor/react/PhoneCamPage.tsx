// 휴대폰 보조 캠 페이지: /proctor/phone?p={짝 코드} (PC 화면의 QR 로 들어온다).
// 휴대폰은 영상이 아니라 JPEG 프레임(변화가 있을 때와 5초마다)을 서버 중계로 PC 에 보내기만 한다.
// 책상 스캔·손·물체 분석과 경고 저장은 전부 응시자 PC 가 받은 프레임으로 한다 (모델·추론·영상 스트리밍 없음).
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Smartphone } from 'lucide-react'
import { Button, Logo, StatusDot } from '../../components/ui'
import { createPhoneRelay, type PhoneRelay } from '../relay/PhoneRelay.ts'
import { VisionSocket } from '../relay/visionSocket.ts'
import { SERVER_VISION_ENABLED } from '../features.ts'
import { parseQualityMode } from '../core/phoneQuality.ts'
import { PhoneFrameSender } from '../relay/phoneSender.ts'
import type { SendMode } from '../relay/phoneSenderCore.ts'
import { openCamera, stopCamera } from '../vision/camera.ts'
import { cx } from '../../components/cx'
import { useLandscape } from './useLandscape.ts'
import { fitBoxStyle, useVideoAspect } from './useVideoAspect.ts'

type Phase = 'connecting' | 'ready' | 'loading' | 'sending' | 'error'

/** 페이지가 다시 불러와져도 남도록 마지막 단계를 탭 저장소에 적어 둔다 (어느 단계에서 끊기는지 알려고) */
const TRACE_KEY = 'pair.phone.lastPhase'
const PHASE_LABEL: Partial<Record<Phase, string>> = {
  loading: '카메라 준비',
  sending: '사진 송신',
}

function readLastPhase(): Phase | null {
  try {
    return sessionStorage.getItem(TRACE_KEY) as Phase | null
  } catch {
    return null // 저장소를 못 쓰는 환경이면 진단 안내만 건너뛴다
  }
}

const STATUS_INTERVAL_MS = 1000
const ORIENTATION_CHECK_MS = 1000
/** 세로 영상일 때 상자 높이 상한 (화면 높이의 %) */
const CAMERA_BOX_MAX_VH = 60
const PREVIEW_MAX_VH = 45

const SERVER_START_NOTICE =
  '시작하면 카메라 사진이 서버로 전송되어 AI가 분석합니다. 거치 위치를 맞출 수 있게 카메라 화면이 이 휴대폰에만 보이며, 미리보기 때문에 따로 보내는 것은 없고 기업 담당자에게도 보이지 않습니다. 이후 안내(키보드·마우스·두 손 점검 등)는 모두 PC 화면에 나옵니다.'

export default function PhoneCamPage() {
  const [params] = useSearchParams()
  const pairCode = params.get('p') ?? ''
  /** 서버 추론 감독: PC 가 QR 주소에 sv=1 을 붙인다. 이때는 사진을 /ws/vision 으로 보내고, 카메라 화면은 이 휴대폰의 미리보기로만 보여 준다 */
  const serverMode = SERVER_VISION_ENABLED && params.get('sv') === '1'
  const rateRef = useRef<{ fps?: number; maxEdge?: number; quality?: number } | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const socketRef = useRef<PhoneRelay | null>(null)
  const senderRef = useRef<PhoneFrameSender | null>(null)
  const modeRef = useRef<SendMode | null>(null)
  const sendingRef = useRef(false)
  /** 서버 모드 미리보기: 촬영용 video 와 같은 스트림을 이 휴대폰 화면에만 띄운다 (전송 없음) */
  const previewRef = useRef<HTMLVideoElement>(null)
  const [previewOn, setPreviewOn] = useState(true)

  const [phaseState, setPhase] = useState<Phase>('connecting')
  const [errorState, setError] = useState('')
  /** 짝 코드 자체가 틀린 경우: 다시 시도 대신 QR 재스캔 안내 */
  const [fatalState, setFatal] = useState(false)
  // QR 없이 들어온 경우는 연결을 시도하지 않고 바로 안내한다
  const phase: Phase = pairCode ? phaseState : 'error'
  const error = pairCode ? errorState : 'PC 화면의 QR 코드로 접속해 주세요.'
  const fatal = pairCode ? fatalState : true
  /** 이 페이지가 다시 불러와지기 전에 마지막으로 있던 단계 */
  const [previousPhase] = useState(readLastPhase)
  useEffect(() => {
    sendingRef.current = phase === 'sending'
    try {
      sessionStorage.setItem(TRACE_KEY, phase)
    } catch {
      // 저장소를 못 쓰면 기록만 못 남긴다
    }
  }, [phase])
  useEffect(() => {
    if (!pairCode) return
    const socket: PhoneRelay = serverMode
      ? new VisionSocket({
          hello: () => ({ type: 'hello', role: 'phone', pairCode }),
          onMessage: (msg) => {
            // 서버가 처음 값(ready.rate)과 이후 조절(rate)을 보낸다. 사진 전송 전에 받은 값은 기억해 둔다
            if (msg.type === 'ready' || msg.type === 'rate') {
              const rate = msg.type === 'ready' ? msg.rate : msg
              if (rate) {
                rateRef.current = rate
                senderRef.current?.setServerRate(rate)
              }
            }
            if (msg.type === 'ready') setPhase((p) => (p === 'connecting' ? 'ready' : p))
            if (msg.type === 'error' && (msg.code === 'UNAUTHORIZED' || msg.code === 'BAD_REQUEST')) {
              setFatal(true)
              setPhase('error')
              setError('연결 정보가 올바르지 않습니다. PC 화면의 QR 코드를 다시 찍어 주세요.')
            }
          },
          onStop: (action) => {
            // 짝 코드 오류·교체·서버 모드 불가는 다시 시도해도 같다
            setFatal(true)
            setPhase('error')
            setError(
              action === 'fallback-legacy'
                ? '서버 감독을 쓸 수 없습니다. 기업 담당자에게 문의해 주세요.'
                : '연결이 끊겼습니다. PC 화면의 QR 코드를 다시 찍어 주세요.',
            )
          },
        })
      : createPhoneRelay(pairCode, (msg) => {
          if (msg.type === 'quality') {
            // 서버가 phone-joined 직후(촬영을 시작하기 전)에도 보내므로 기억해 두었다가 송신기가 만들어지면 적용한다
            const mode = parseQualityMode(msg.mode)
            if (mode) {
              modeRef.current = mode
              senderRef.current?.setRequestedMode(mode)
            }
          }
          if (msg.type === 'phone-joined') setPhase((p) => (p === 'connecting' ? 'ready' : p))
          if (msg.type === 'error') {
            setFatal(true)
            setPhase('error')
            setError(msg.message)
          }
        })
    socketRef.current = socket
    // 타이머가 예정보다 얼마나 늦게 도는지 잰다 (메인 스레드가 오래 막히면 상태 전송이 밀린다)
    let lastTick = performance.now()
    let maxLag = 0
    const statusTimer = window.setInterval(() => {
      const now = performance.now()
      maxLag = Math.max(maxLag, Math.round(now - lastTick - STATUS_INTERVAL_MS))
      lastTick = now
      // 서버는 phone-status 도 "신호"로 센다. 다른 앱으로 전환한 동안에는 보내지 않아야 응답 없음(stale)이 제때 잡힌다
      if (document.visibilityState === 'hidden') return
      socket.send({
        type: 'phone-status',
        status: { sending: sendingRef.current, bytesSent: socket.bytesSent, relay: socket.health(maxLag) },
      })
    }, STATUS_INTERVAL_MS)
    // 다른 앱으로 전환하면 촬영이 멈춰 프레임·생존 신호가 끊기고, 서버가 15초 뒤 PC 에 응답 없음(stale)을 알린다.
    // (운영 중계는 phone-alert 를 전달하지 않으므로 따로 알리지 않는다)
    return () => {
      window.clearInterval(statusTimer)
      senderRef.current?.stop()
      senderRef.current = null
      socket.close()
      stopCamera(streamRef.current)
    }
  }, [pairCode, serverMode])

  // 송신 중에 카메라 영상이 세로(높이 > 너비)면 가로로 돌리라고 알린다. 감독관이 보는 사진도 이 방향 그대로다
  const [portrait, setPortrait] = useState(false)
  useEffect(() => {
    if (phase !== 'sending') return
    const timer = window.setInterval(() => {
      const v = videoRef.current
      if (v && v.videoWidth > 0) setPortrait(v.videoHeight > v.videoWidth)
    }, ORIENTATION_CHECK_MS)
    return () => window.clearInterval(timer)
  }, [phase])

  // 미리보기는 이미 연 카메라 스트림을 그대로 붙인다 (카메라를 다시 열지 않는다). 꺼도 촬영용 video 는 계속 돈다
  const showPreview = serverMode && previewOn && phase === 'sending'
  // 영상 상자는 영상의 실제 비율에 맞춘다 (비율이 다른 검정 상자 안에 넣으면 양옆이 검게 비어 보인다)
  const aspect = useVideoAspect(videoRef, !serverMode)
  const previewAspect = useVideoAspect(previewRef, showPreview)
  // 휴대폰을 가로로 돌렸으면 미리보기·카메라 화면이 휴대폰 화면 전체를 채운다 (영상은 자르지 않고 보내며, 화면에서만 가장자리가 조금 잘릴 수 있다)
  const landscape = useLandscape()
  const previewFill = showPreview && landscape
  const cameraFill = !serverMode && landscape && phase === 'sending'
  useEffect(() => {
    const preview = previewRef.current
    if (!showPreview || !preview || !streamRef.current) return
    preview.srcObject = streamRef.current
    preview.play().catch(() => undefined) // 자동재생이 막혀도 촬영·전송에는 영향이 없다
    return () => {
      preview.srcObject = null
    }
  }, [showPreview])

  async function start() {
    const video = videoRef.current
    if (!video) return
    setError('')
    try {
      setPhase('loading')
      await (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<unknown> } }).wakeLock
        ?.request('screen')
        .catch(() => undefined)
      // 책상 스캔 때 고해상도 프레임을 만들 수 있도록 카메라는 1280×720 으로 연다 (평소 송신은 512px 로 줄여 보낸다)
      if (!streamRef.current) streamRef.current = await openCamera(video, 'user', { width: 1280, height: 720 })
      const socket = socketRef.current
      if (socket && !senderRef.current) {
        const sender = new PhoneFrameSender(video, socket)
        sender.setRequestedMode(modeRef.current)
        if (serverMode) {
          sender.enableServerMode()
          if (rateRef.current) sender.setServerRate(rateRef.current)
        }
        socket.onFrameDropped(() => sender.frameDropped())
        senderRef.current = sender
      }
      senderRef.current?.start()
      setPhase('sending')
    } catch (e) {
      setPhase('error')
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="mobile-layout mx-auto flex min-h-full w-full max-w-[560px] flex-col bg-bg">
      <header className="flex h-12 items-center gap-2 border-b border-line bg-panel px-4">
        <Logo linked={false} />
        <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-text-muted">
          <Smartphone size={15} aria-hidden /> 보조 카메라
        </span>
      </header>
      {serverMode ? (
        // 서버 모드: 휴대폰 영상은 화면에 띄우지 않는다. 촬영에 필요한 video 는 보이지 않게 둔다 (display:none 은 프레임이 멈출 수 있다)
        <video ref={videoRef} aria-hidden="true" tabIndex={-1} className="pointer-events-none fixed top-0 left-0 size-[2px] opacity-0" />
      ) : (
        // 가로로 돌려 송신 중이면 영상이 화면 전체를 채운다 (작은 상자와 검은 여백 없이)
        <div
          className={cameraFill ? 'fixed inset-0 z-40 bg-black' : 'relative mx-auto bg-panel-raised'}
          style={cameraFill ? undefined : fitBoxStyle(aspect, CAMERA_BOX_MAX_VH, 4 / 3)}
        >
          <video
            ref={videoRef}
            className={cx('size-full', cameraFill ? 'object-cover' : 'object-contain')}
            aria-label="휴대폰 카메라 화면"
          />
        </div>
      )}

      <main className="flex flex-col gap-3 p-4">
        {phase === 'connecting' && <p className="text-[15px]">PC 와 연결하는 중입니다</p>}
        {phase === 'loading' && <p className="text-[15px]">카메라를 준비하는 중입니다</p>}
        {phase === 'error' && (
          <p role="alert" className="rounded-lg border border-alert/40 bg-alert/10 px-3 py-2 text-[14px] text-alert">
            {error}
          </p>
        )}
        {(phase === 'ready' || (phase === 'error' && !fatal)) && (
          <>
            {previousPhase && PHASE_LABEL[previousPhase] && (
              <p
                role="status"
                className="rounded-lg border border-caution/40 bg-caution/10 px-3 py-2 text-[13px] leading-5 break-keep text-text"
              >
                이 페이지가 &quot;{PHASE_LABEL[previousPhase]}&quot; 단계에서 다시 불러와졌습니다. 처음부터 다시 진행해 주세요. 계속
                반복되면 이 단계를 알려 주세요.
              </p>
            )}
            <p className="text-[14px] leading-6 break-keep text-text-muted">
              {serverMode
                ? SERVER_START_NOTICE
                : '시작하면 카메라 사진이 PC 로 전달됩니다(변화가 있을 때와 5초마다). 이후 안내(책상 스캔 등)는 모두 PC 화면에 나옵니다. 평소 사진은 서버가 저장하지 않고 PC 로만 넘기며 분석은 PC 에서 합니다. 이상이 감지되면 그 앞뒤 사진만 부정행위 검토용으로 저장됩니다.'}
            </p>
            <Button variant="primary" size="lg" onClick={() => void start()}>
              {phase === 'error' ? '다시 시도' : '보조 캠 시작'}
            </Button>
          </>
        )}
        {phase === 'sending' && (
          <>
            <StatusDot status="ok" label="사진 송신 중" />
            <p className="text-[15px] leading-6 break-keep">
              <b>PC 화면의 안내를 따라 주세요.</b> 휴대폰은 <b>가로로 눕혀</b> 세워 두세요. 책상 스캔 때는 책상 전체가 보이는 곳에, 시험
              중에는 카메라에 <b>두 손, 키보드, 시험 화면</b>이 함께 보이게 놓습니다.
            </p>
            {portrait && (
              <p
                role="alert"
                className="rounded-lg border border-alert/40 bg-alert/10 px-3 py-2 text-[14px] font-semibold leading-6 break-keep text-alert"
              >
                휴대폰이 세로로 놓여 있습니다. 가로로 돌려 세워 주세요. (자동 회전이 꺼져 있으면 켜 주세요)
              </p>
            )}
            <p className="text-[13px] text-text-muted">시험이 끝날 때까지 이 화면을 켜 두세요.</p>
            {serverMode && (
              <section aria-label="카메라 미리보기" className="flex flex-col gap-2">
                {showPreview && (
                  <div
                    className={previewFill ? 'fixed inset-0 z-40 bg-black' : 'relative mx-auto overflow-hidden rounded-lg bg-panel-raised'}
                    style={previewFill ? undefined : fitBoxStyle(previewAspect, PREVIEW_MAX_VH, 4 / 3)}
                  >
                    <video
                      ref={previewRef}
                      muted
                      playsInline
                      autoPlay
                      className={cx('size-full', previewFill ? 'object-cover' : 'object-contain')}
                      aria-label="내 휴대폰 카메라 미리보기"
                    />
                    {previewFill && (
                      <Button variant="secondary" size="sm" className="absolute top-3 right-3" onClick={() => setPreviewOn(false)}>
                        <EyeOff size={16} aria-hidden /> 미리보기 끄기
                      </Button>
                    )}
                  </div>
                )}
                <p className="text-[13px] leading-5 break-keep text-text-muted">
                  미리보기는 이 휴대폰에만 보이며 따로 전송되지 않습니다. 키보드·마우스·두 손이 모두 보이게 맞춘 뒤 꺼 두어도 됩니다.
                </p>
                <Button
                  variant="secondary"
                  size="md"
                  className="w-[148px] self-start"
                  aria-pressed={previewOn}
                  onClick={() => setPreviewOn((v) => !v)}
                >
                  {previewOn ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                  {previewOn ? '미리보기 끄기' : '미리보기 켜기'}
                </Button>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
