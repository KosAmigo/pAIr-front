import { useRef, useState } from 'react'
import {
  acceptTopicCheck,
  excludeFor,
  pickSuggestion,
  recordSuggestions,
  suggestErrorMessage,
  suggestRequest,
  taskGenApi,
  type GenTrack,
  type SuggestStore,
  type Suggestion,
} from '../../../data/taskGen'

export function useSuggestions() {
  const [store, setStore] = useState<SuggestStore>({})
  const [loading, setLoading] = useState<GenTrack | null>(null)
  const [error, setError] = useState<{ track: GenTrack; text: string } | null>(null)
  const seq = useRef(0)

  const ask = async (track: GenTrack, topic: string) => {
    if (loading) return
    const my = ++seq.current
    setLoading(track)
    setError(null)
    try {
      const res = await taskGenApi.suggest(suggestRequest({ track, topic }, excludeFor(store[track], topic)))
      if (my !== seq.current) return
      setStore((s) => recordSuggestions(s, track, topic, res))
    } catch (e) {
      if (my === seq.current) setError({ track, text: suggestErrorMessage(e) })
    } finally {
      if (my === seq.current) setLoading(null)
    }
  }

  return {
    store,
    loading,
    error,
    ask,
    pick: (track: GenTrack, s: Suggestion) => setStore((st) => pickSuggestion(st, track, s.situation)),
    accept: (track: GenTrack) => setStore((st) => acceptTopicCheck(st, track)),
  }
}
