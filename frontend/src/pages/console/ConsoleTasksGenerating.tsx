import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { useConsoleCrumbs } from '../../components/consoleCrumbs'
import { PageHeader } from '../../components/SelfShell'
import { cx } from '../../components/cx'
import { taskGenApi } from '../../data/taskGen'
import { isEnded, listTabOf, type ListTab } from '../../data/taskGenJobs'
import { CreateTaskButton } from './task/GenActionButtons'
import { GenJobDetail } from './task/GenJobDetail'
import { GenJobList } from './task/GenJobList'
import { refreshGenJobs, useGenJobs } from './task/useGenJobs'

const READ_KEY = 'pair.genRead'
function loadRead(): ReadonlySet<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(READ_KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}
function saveRead(s: ReadonlySet<string>) {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...s].slice(-200)))
  } catch {}
}

export default function ConsoleTasksGenerating() {
  useConsoleCrumbs(['만드는 중인 과제'])
  const [params, setParams] = useSearchParams()
  const jobs = useGenJobs()
  const selected = params.get('job')
  const select = (id: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.delete('tab')
        if (id) n.set('job', id)
        else n.delete('job')
        return n
      },
      { replace: false },
    )

  const selectTab = (t: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.set('tab', t)
        return n
      },
      { replace: true },
    )

  const row = jobs.rows?.find((j) => j.jobId === selected) ?? null
  const listTab = listTabOf(params.get('list'), row)
  const selectListTab = (t: ListTab) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.set('list', t)
        return n
      },
      { replace: true },
    )
  const rows = jobs.rows

  const [read, setRead] = useState<ReadonlySet<string>>(loadRead)
  const ended = !!row && isEnded(row.status)
  useEffect(() => {
    if (!selected || !ended) return
    // oxlint-disable-next-line react/set-state-in-effect -- 주소(?job=)로 열린 카드를 읽음으로 기록한다. 선택이 주소에서 오므로 이벤트 핸들러로 옮길 수 없다
    setRead((r) => {
      if (r.has(selected)) return r
      const n = new Set(r).add(selected)
      saveRead(n)
      return n
    })
  }, [selected, ended])

  const clearOne = async (id: string) => {
    await taskGenApi.seen(id)
    if (id === selected) select(null)
    await refreshGenJobs()
  }
  const clearAll = async () => {
    await taskGenApi.seenAll()
    if (ended) select(null)
    await refreshGenJobs()
  }

  return (
    <>
      <PageHeader label="GENERATING" title="만드는 중인 과제">
        <CreateTaskButton size="md" />
      </PageHeader>
      <div className="grid w-full items-start gap-5 px-4 pt-4 pb-12 md:px-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className={cx('min-w-0', selected && 'hidden lg:block')}>
          <GenJobList
            rows={rows}
            error={jobs.error}
            selected={selected}
            read={read}
            listTab={listTab}
            onListTab={selectListTab}
            onSelect={select}
            onChanged={jobs.refresh}
            onClearOne={clearOne}
            onClearAll={clearAll}
            fetchedAt={jobs.fetchedAt}
            refreshing={jobs.refreshing}
            onRefresh={() => void jobs.refreshNow()}
          />
        </div>
        <div className={cx('min-w-0', !selected && 'hidden lg:block')}>
          {selected ? (
            <GenJobDetail key={selected} jobId={selected} row={row} tab={params.get('tab')} onTab={selectTab} onBack={() => select(null)} />
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong px-6 py-16 text-center">
              <MousePointerClick size={28} className="text-text-faint" aria-hidden />
              <p className="text-[15px] font-semibold break-keep text-text-muted">
                왼쪽에서 작업을 고르면 진행 단계와 만들어진 내용을 볼 수 있어요.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
