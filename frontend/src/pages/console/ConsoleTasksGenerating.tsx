// DESIGN.md §7-9-2-1 만드는 중인 과제 (ADMIN). 왼쪽 목록(대기·진행 + 아직 확인하지 않은 끝난 것) + 오른쪽 상세.
// 고른 작업은 주소(?job=)에 남아 새로고침해도 유지된다. 1024px 미만에서는 목록과 상세 중 하나만 보인다.
// 끝난 작업을 열면 확인(POST /task-gen/{id}/seen)으로 서버에 남기고 목록을 다시 받는다. 확인한 작업은 서버 목록에서 빠지지만,
// 지금 열어 둔 작업은 보는 동안 목록에 붙잡아 둔다(다른 작업을 고르거나 닫으면 빠진다).
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { useConsoleCrumbs } from '../../components/consoleCrumbs'
import { PageHeader } from '../../components/SelfShell'
import { cx } from '../../components/cx'
import { taskGenApi, type JobRow } from '../../data/taskGen'
import { isEnded } from '../../data/taskGenJobs'
import { CreateTaskButton } from './task/GenActionButtons'
import { GenJobDetail } from './task/GenJobDetail'
import { GenJobList } from './task/GenJobList'
import { GenRefreshButton } from './task/GenRefreshButton'
import { refreshGenJobs, useGenJobs } from './task/useGenJobs'

export default function ConsoleTasksGenerating() {
  useConsoleCrumbs(['만드는 중인 과제'])
  const [params, setParams] = useSearchParams()
  const jobs = useGenJobs()
  const selected = params.get('job')
  const select = (id: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        if (id) n.set('job', id)
        else n.delete('job')
        return n
      },
      { replace: false },
    )

  // 열어 둔 작업의 마지막 모습: 확인해서 서버 목록에서 빠져도 보는 동안 목록에 남긴다
  const [held, setHeld] = useState<JobRow | null>(null)
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set())
  const sent = useRef(new Set<string>())
  const live = jobs.rows?.find((j) => j.jobId === selected) ?? null
  if (live && held !== live) setHeld(live)
  else if (!live && held && held.jobId !== selected) setHeld(null)
  const row = live ?? (held?.jobId === selected ? held : null)
  const rows = jobs.rows && row && !live ? [...jobs.rows, row] : jobs.rows

  // 끝난 작업을 열면(또는 보는 동안 끝나면) 한 번 확인으로 보낸다
  const ended = !!row && isEnded(row.status)
  useEffect(() => {
    if (!selected || !ended || sent.current.has(selected)) return
    sent.current.add(selected)
    taskGenApi
      .seen(selected)
      .then(() => setSeen((s) => new Set(s).add(selected)))
      .catch(() => sent.current.delete(selected)) // 실패하면 다음에 다시 연다
      .finally(() => void refreshGenJobs())
  }, [selected, ended])

  const seenAll = async (ids: string[]) => {
    await taskGenApi.seenAll()
    ids.forEach((id) => sent.current.add(id))
    setSeen((s) => new Set([...s, ...ids]))
    await refreshGenJobs()
  }

  return (
    <>
      <PageHeader label="GENERATING" title="만드는 중인 과제" aside={<GenRefreshButton fetchedAt={jobs.fetchedAt} refreshing={jobs.refreshing} onRefresh={() => void jobs.refreshNow()} />}>
        <CreateTaskButton size="md" />
      </PageHeader>
      <div className="grid w-full items-start gap-5 px-4 pt-4 pb-12 md:px-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className={cx('min-w-0', selected && 'hidden lg:block')}>
          <GenJobList rows={rows} error={jobs.error} selected={selected} seen={seen} onSelect={select} onChanged={jobs.refresh} onSeenAll={seenAll} />
        </div>
        <div className={cx('min-w-0', !selected && 'hidden lg:block')}>
          {selected ? (
            <GenJobDetail key={selected} jobId={selected} row={row} onBack={() => select(null)} />
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong px-6 py-16 text-center">
              <MousePointerClick size={28} className="text-text-faint" aria-hidden />
              <p className="text-[15px] font-semibold break-keep text-text-muted">왼쪽에서 작업을 고르면 진행 단계와 만들어진 내용을 볼 수 있어요.</p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
