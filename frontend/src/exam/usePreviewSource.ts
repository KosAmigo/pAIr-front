import { useMemo } from 'react'
import type { AttemptView, Material } from '../api'
import type { ConsoleTaskDetail } from '../consoleApi'
import { useTaskFiles, useMaterials, useTaskQuestions } from '../data/taskReview'
import { toCandidateQuestion } from '../data/taskBoard'
import type { Question } from '../data/questions'

export type PreviewSource = {
  code: string
  view: AttemptView
  materials: Material[]
  contents: Record<string, string>
  questions: Question[]
}

export type PreviewLoad = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; source: PreviewSource }

const NO_FILE_API = '// 파일 내용을 보여 줄 관리자 API가 아직 서버에 없어요.'

export function usePreviewSource(code: string, detail: ConsoleTaskDetail | null): PreviewLoad {
  const biz = detail ? detail.summary.type !== 'dev' : false
  const files = useTaskFiles(code, !!detail)
  const mats = useMaterials(code, !!detail)
  const qLoad = useTaskQuestions(code, !!detail && biz)
  // useLoad 는 렌더마다 새 객체를 돌려주므로, 메모 의존성은 상태·데이터 같은 안정된 값으로 푼다
  const fState = files.state
  const fData = files.state === 'ready' ? files.data : null
  const fError = files.state === 'error' ? files.message : null
  const mState = mats.state
  const mData = mats.state === 'ready' ? mats.data : null
  const mError = mats.state === 'error' ? mats.message : null
  const qState = qLoad.state
  const qData = qLoad.state === 'ready' ? qLoad.data : null
  const qError = qLoad.state === 'error' ? qLoad.message : null
  return useMemo<PreviewLoad>(() => {
    if (!detail) return { state: 'loading' }
    const err = fError ?? mError ?? qError
    if (fState === 'error' || mState === 'error' || qState === 'error') return { state: 'error', message: err ?? '' }
    if (fState === 'loading' || mState === 'loading' || (biz && qState === 'loading')) return { state: 'loading' }
    const d = detail.definition
    const visible = fData ? fData.filter((f) => f.visibility === 'VISIBLE' && f.content != null) : []
    const contents: Record<string, string> = Object.fromEntries(visible.map((f) => [f.path, f.content ?? '']))
    if (fState === 'missing' && d.openFile) contents[d.openFile] = NO_FILE_API
    const materials: Material[] = mData ?? []
    const questions: Question[] = qData ? qData.map(toCandidateQuestion).sort((a, b) => a.seq - b.seq) : []
    const view: AttemptView = {
      attempt: {
        id: code,
        taskId: code,
        provider: '',
        model: '',
        startedAt: new Date(0).toISOString(),
        submittedAt: null,
        status: 'SOLVING',
        error: null,
      },
      task: d,
      files: Object.keys(contents),
      turns: [],
      elapsedSeconds: 0,
    }
    return { state: 'ready', source: { code, view, materials, contents, questions } }
  }, [detail, fState, fData, fError, mState, mData, mError, qState, qData, qError, biz, code])
}
