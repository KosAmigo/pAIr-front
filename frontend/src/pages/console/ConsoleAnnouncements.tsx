import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Megaphone } from 'lucide-react'
import { announcementsApi, type Announcement, type AnnouncementLevel } from '../../api'
import { Select } from '../../components/Select'
import { Button, Panel } from '../../components/ui'
import { adminAnnouncementsQuery, DURATION_OPTIONS } from '../../data/announcements'
import { errorMessage, queryKeys } from '../../data/queryKeys'

const LEVELS: { value: AnnouncementLevel; label: string }[] = [
  { value: 'INFO', label: '안내' },
  { value: 'WARNING', label: '주의(점검·지연)' },
  { value: 'ERROR', label: '장애' },
]
const levelLabel = Object.fromEntries(LEVELS.map((l) => [l.value, l.label])) as Record<AnnouncementLevel, string>
const MAX_LENGTH = 200
const HOUR_MS = 3_600_000
const when = (v: string) => new Date(v).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

const stateOf = (a: Announcement) => (a.active ? '표시 중' : a.closedAt ? '내림' : '기간 끝남')

export default function ConsoleAnnouncements() {
  const [message, setMessage] = useState('')
  const [level, setLevel] = useState<AnnouncementLevel>('WARNING')
  const [duration, setDuration] = useState('6')
  const client = useQueryClient()
  const list = useQuery(adminAnnouncementsQuery)
  const refresh = () => {
    void client.invalidateQueries({ queryKey: queryKeys.adminAnnouncements })
    void client.invalidateQueries({ queryKey: queryKeys.announcements })
  }
  const create = useMutation({
    mutationFn: () => {
      const hours = DURATION_OPTIONS.find((o) => o.value === duration)?.hours ?? null
      return announcementsApi.create({
        message: message.trim(),
        level,
        endsAt: hours == null ? null : new Date(Date.now() + hours * HOUR_MS).toISOString(),
      })
    },
    onSuccess: () => {
      setMessage('')
      refresh()
    },
  })
  const close = useMutation({ mutationFn: announcementsApi.close, onSuccess: refresh })
  const error = errorMessage(create.error ?? close.error ?? list.error)

  return (
    <div className="flex flex-col gap-4">
      <Panel label="공지 올리기" title="장애·점검 공지">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (message.trim()) create.mutate()
          }}
        >
          <label className="flex flex-col gap-1 text-sm text-text-muted">
            문구 (모든 화면 맨 위에 보입니다)
            <input
              value={message}
              maxLength={MAX_LENGTH}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="예: 14:00~14:30 추론 서버 점검으로 감독이 일시 중단됩니다."
              className="h-9 rounded-md border border-line-strong bg-panel px-3 text-sm text-text"
            />
            <span className="self-end font-mono text-xs">
              {message.length}/{MAX_LENGTH}
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Select ariaLabel="공지 종류" value={level} options={LEVELS} onChange={setLevel} className="min-w-44" />
            <Select ariaLabel="표시 기간" value={duration} options={DURATION_OPTIONS} onChange={setDuration} className="min-w-36" />
            <Button type="submit" variant="primary" disabled={!message.trim() || create.isPending}>
              <Megaphone size={14} aria-hidden /> 올리기
            </Button>
          </div>
        </form>
      </Panel>
      {error && (
        <p role="alert" className="text-sm text-alert">
          {error}
        </p>
      )}
      <Panel label="최근 공지" flush>
        {!list.data ? (
          <p className="p-6 text-sm text-text-muted">불러오는 중…</p>
        ) : list.data.length === 0 ? (
          <p className="p-10 text-center text-sm text-text-muted">올린 공지가 없습니다.</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.data.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-text">{a.message}</p>
                  <p className="mt-1 text-xs text-text-muted">
                    {levelLabel[a.level]} · {stateOf(a)} · {when(a.createdAt)}
                    {a.endsAt ? ` ~ ${when(a.endsAt)}` : ''}
                  </p>
                </div>
                {a.active && (
                  <Button size="sm" onClick={() => close.mutate(a.id)} disabled={close.isPending}>
                    내리기
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
