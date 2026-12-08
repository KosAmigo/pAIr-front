// 증거사진 위에 얹는 오버레이: 웹캠 얼굴·귀·어깨. 원본 사진은 그대로 두고 0~1 좌표를 사진 영역에 환산해 그린다.
import { useEffect, useState } from 'react'
import { cx } from '../../components/cx'
import {
  approxLabel,
  boxToRect,
  containedRect,
  earRect,
  headLabel,
  shoulderLine,
  type PickedFaces,
  type PickedShoulder,
  type PixelRect,
} from './evidenceView'

/** object-contain 으로 그려진 사진의 실제 영역(칸 크기·사진 크기가 바뀌면 다시 잰다) */
export function useImageArea(imgRef: React.RefObject<HTMLImageElement | null>): PixelRect | null {
  const [area, setArea] = useState<PixelRect | null>(null)
  useEffect(() => {
    const img = imgRef.current
    if (!img) return
    const measure = () => setArea(containedRect(img.clientWidth, img.clientHeight, img.naturalWidth, img.naturalHeight))
    measure()
    img.addEventListener('load', measure)
    const ro = new ResizeObserver(measure)
    ro.observe(img)
    return () => {
      img.removeEventListener('load', measure)
      ro.disconnect()
    }
  }, [imgRef])
  return area
}

/** 선명: 이 사진 시각의 검출. 흐림(점선·불투명도 60%): 가장 가까운 검출이지만 정확한 시각은 아님 */
const layerClass = (exact: boolean) => cx('pointer-events-none absolute inset-0', !exact && 'opacity-60')

export function FaceOverlay({ imgRef, picked }: { imgRef: React.RefObject<HTMLImageElement | null>; picked: PickedFaces }) {
  const area = useImageArea(imgRef)
  if (!area) return null
  const { faces, exact, deltaMs } = picked
  return (
    <div className={layerClass(exact)} aria-hidden>
      {faces.map((f, i) => {
        const r = boxToRect(f, area)
        const parts = [faces.length > 1 ? `얼굴 ${i + 1}` : '얼굴', headLabel(f.yaw, f.pitch), exact ? '' : approxLabel(deltaMs)].filter(
          Boolean,
        )
        return (
          <div key={i}>
            <div
              className={cx('absolute rounded-[2px] border-2 border-alert shadow-[0_0_0_1px_rgba(0,0,0,0.6)]', !exact && 'border-dashed')}
              style={{ left: r.left, top: r.top, width: r.width, height: r.height }}
            >
              <span className="absolute left-0 top-0 -translate-y-full whitespace-nowrap bg-alert px-1 text-[11px] font-semibold leading-4 text-white">
                {parts.join(' · ')}
              </span>
            </div>
            {[f.leftEar, f.rightEar].map((ear, k) => {
              if (!ear) return null
              const e = earRect(ear, f, area)
              // 귀 테두리: 얼굴 박스보다 눈에 띄게 노란 테두리. 좌우는 모델마다 부호가 달라 "귀"로만 쓴다
              return (
                <div
                  key={k}
                  className={cx(
                    'absolute rounded-[50%] border-2 border-caution shadow-[0_0_0_1px_rgba(0,0,0,0.6)]',
                    !exact && 'border-dashed',
                  )}
                  style={{ left: e.left, top: e.top, width: e.width, height: e.height }}
                >
                  <span className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap bg-caution px-1 text-[10px] font-semibold leading-4 text-white">
                    귀
                  </span>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

export function ShoulderOverlay({ imgRef, picked }: { imgRef: React.RefObject<HTMLImageElement | null>; picked: PickedShoulder }) {
  const area = useImageArea(imgRef)
  if (!area) return null
  const { shoulder, exact, deltaMs } = picked
  const l = shoulderLine(shoulder, area)
  const dot = 'absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-alert'
  return (
    <div className={layerClass(exact)} aria-hidden>
      <div
        className={cx('absolute border-t-2 border-alert shadow-[0_0_0_1px_rgba(0,0,0,0.6)]', !exact && 'border-dashed')}
        style={{ left: l.x0, top: l.y, width: Math.max(0, l.x1 - l.x0) }}
      >
        <span className="absolute left-0 top-0 -translate-y-full whitespace-nowrap bg-alert px-1 text-[11px] font-semibold leading-4 text-white">
          {exact ? '어깨선' : `어깨선 ${approxLabel(deltaMs)}`}
        </span>
      </div>
      <span className={dot} style={{ left: l.x0, top: l.y }} />
      <span className={dot} style={{ left: l.x1, top: l.y }} />
    </div>
  )
}
