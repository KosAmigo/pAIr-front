import { useEffect, useState, type RefObject } from 'react'

export function useInViewPause(ref: RefObject<Element | null>) {
  const [offscreen, setOffscreen] = useState(false)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOffscreen(!e.isIntersecting))
    io.observe(el)
    const vis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', vis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', vis)
    }
  }, [ref])
  return offscreen || hidden
}
