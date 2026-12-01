// 과제 미리보기용 데이터. 응시 화면(RealExam)이 서버 응시 대신 이 값으로 같은 화면을 그린다.
// 관리자 API(과제 정의·파일·자료·문항)를 응시자가 보는 모양으로 바꾼다. 숨은 파일·정답은 넣지 않는다.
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
  /** 응시자에게 보이는 파일 내용 (경로 → 내용) */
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
  return useMemo<PreviewLoad>(() => {
    if (!detail) return { state: 'loading' }
    for (const l of [files, mats, qLoad]) if (l.state === 'error') return { state: 'error', message: l.message }
    if (files.state === 'loading' || mats.state === 'loading' || (biz && qLoad.state === 'loading')) return { state: 'loading' }
    const d = detail.definition
    const visible = files.state === 'ready' ? files.data.filter((f) => f.visibility === 'VISIBLE' && f.content != null) : []
    const contents: Record<string, string> = Object.fromEntries(visible.map((f) => [f.path, f.content ?? '']))
    if (files.state === 'missing' && d.openFile) contents[d.openFile] = NO_FILE_API
    const materials: Material[] = mats.state === 'ready' ? mats.data : []
    const questions: Question[] = qLoad.state === 'ready' ? qLoad.data.map(toCandidateQuestion).sort((a, b) => a.seq - b.seq) : []
    const view: AttemptView = {
      attempt: { id: code, taskId: code, provider: '', model: '', startedAt: new Date(0).toISOString(), submittedAt: null, status: 'SOLVING', error: null },
      task: d,
      files: Object.keys(contents),
      turns: [],
      elapsedSeconds: 0,
    }
    return { state: 'ready', source: { code, view, materials, contents, questions } }
  }, [detail, files, mats, qLoad, biz, code])
}
