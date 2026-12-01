// DESIGN.md §7-9-2-1 만드는 중인 과제 (ADMIN). 왼쪽 목록(대기·진행 + 아직 확인하지 않은 끝난 것) + 오른쪽 상세.
// 고른 작업은 주소(?job=)에, 고른 상세 탭은 ?tab=에 남아 새로고침해도 유지된다. 1024px 미만에서는 목록과 상세 중 하나만 보인다.
// 끝난 작업은 열어 봐도 목록에 남는다. 열면 '안 읽음' 점만 꺼지고(브라우저 localStorage 에 기록, 서버 호출 없음),
// 직접 비울 때만 빠진다: 카드마다 X(POST /task-gen/{id}/seen), 머리줄 '비우기'(POST /task-gen/seen-all). 만든 과제는 과제 목록에 그대로 남는다.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { useConsoleCrumbs } from '../../components/consoleCrumbs'
import { PageHeader } from '../../components/SelfShell'
import { cx } from '../../components/cx'
import { taskGenApi } from '../../data/taskGen'
import { isEnded } from '../../data/taskGenJobs'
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
  } catch {
    /* 저장 못 해도 화면은 그대로 */
  }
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
  const rows = jobs.rows

  // 열어 본 끝난 작업: 안 읽음 점을 끈다(브라우저에만 기록)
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

  // 개별 비우기: 서버에서 확인 처리하면 목록에서 빠진다. 열어 둔 카드면 상세도 닫는다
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
          <GenJobList rows={rows} error={jobs.error} selected={selected} read={read} onSelect={select} onChanged={jobs.refresh} onClearOne={clearOne} onClearAll={clearAll} fetchedAt={jobs.fetchedAt} refreshing={jobs.refreshing} onRefresh={() => void jobs.refreshNow()} />
        </div>
        <div className={cx('min-w-0', !selected && 'hidden lg:block')}>
          {selected ? (
            <GenJobDetail key={selected} jobId={selected} row={row} tab={params.get('tab')} onTab={selectTab} onBack={() => select(null)} />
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
