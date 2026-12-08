import { useEffect, useState, type CSSProperties, type RefObject } from 'react'

/** 영상의 실제 가로/세로 비율 (아직 모르면 null). 영상이 바뀌거나 휴대폰을 돌려 크기가 바뀌면 따라간다. video 가 조건부로 그려지면 그려진 동안만 mounted=true */
export function useVideoAspect(ref: RefObject<HTMLVideoElement | null>, mounted: boolean = true): number | null {
  const [aspect, setAspect] = useState<number | null>(null)
  useEffect(() => {
    const video = ref.current
    if (!mounted || !video) return
    const read = () => setAspect(video.videoWidth > 0 && video.videoHeight > 0 ? video.videoWidth / video.videoHeight : null)
    read()
    video.addEventListener('loadedmetadata', read)
    video.addEventListener('resize', read)
    return () => {
      video.removeEventListener('loadedmetadata', read)
      video.removeEventListener('resize', read)
    }
  }, [ref, mounted])
  return aspect
}

/**
 * 영상 비율에 맞춘 상자 크기. 가로 영상은 폭을 꽉 채우고, 세로 영상은 높이(maxVh)에 맞춘다.
 * 비율을 모를 때는 fallback(기본 16:9) 로 잡는다. 상자가 영상과 같은 비율이라 양옆에 빈 검정 칸이 생기지 않는다.
 */
export function fitBoxStyle(aspect: number | null, maxVh: number, fallback = 16 / 9): CSSProperties {
  const ratio = aspect ?? fallback
  return ratio >= 1
    ? { aspectRatio: ratio, width: '100%', maxHeight: `${maxVh}vh` }
    : { aspectRatio: ratio, height: `${maxVh}vh`, maxWidth: '100%' }
}
