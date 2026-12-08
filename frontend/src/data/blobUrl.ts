import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from './queryKeys'

export type BlobUrl = { url: string | null; error: unknown; loading: boolean }

export function useBlobUrl(key: (string | number)[] | null, fetcher: () => Promise<Blob>, enabled = true): BlobUrl {
  const on = key != null && enabled
  const q = useQuery({
    queryKey: queryKeys.blob(...(key ?? [])),
    queryFn: fetcher,
    enabled: on,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  })
  const blob = on ? (q.data ?? null) : null
  const [made, setMade] = useState<{ blob: Blob; url: string } | null>(null)
  useEffect(() => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    // oxlint-disable-next-line react/set-state-in-effect -- Blob 에서 만든 objectURL 은 해제해야 하는 외부 자원이라 effect 에서 만들고 푼다
    setMade({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  const url = blob && made?.blob === blob ? made.url : null
  const error = on ? q.error : null
  return { url, error, loading: on && !error && !url }
}
