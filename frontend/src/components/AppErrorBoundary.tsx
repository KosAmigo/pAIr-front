import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from './ui'
import { reportReactError } from '../errorReport'

type State = { error: Error | null }

/**
 * 라우터 바깥의 마지막 방어선. 화면 그리기 중 처리되지 않은 오류가 나면 React 는 화면 전체를 지워 빈 화면이 된다.
 * 그 대신 안내 화면과 새로고침 버튼을 보여 준다. (배포 직후 지워진 청크를 못 불러온 경우도 여기로 온다)
 */
export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('화면 오류', error, info.componentStack)
    reportReactError(error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-alert/10 text-alert">
          <TriangleAlert size={28} aria-hidden />
        </span>
        <h1 className="text-[22px] leading-8 font-bold text-text">화면을 불러오지 못했습니다</h1>
        <p className="max-w-[420px] text-[15px] leading-6 break-keep text-text-muted">
          새 버전이 배포되었거나 일시적인 오류일 수 있습니다. 새로고침하면 대부분 해결됩니다. 계속되면 아래 내용을 팀에 알려 주세요.
        </p>
        <p className="max-w-[560px] rounded-md bg-panel-sunken px-3 py-1.5 font-mono text-[12px] break-all text-text-muted">
          {this.state.error.message}
        </p>
        <Button variant="primary" onClick={() => window.location.reload()}>
          <RefreshCw size={16} aria-hidden /> 새로고침
        </Button>
      </div>
    )
  }
}
