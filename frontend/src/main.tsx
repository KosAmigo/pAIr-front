import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/600.css'
import './index.css'
import App from './App.tsx'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './queryClient'
import { installPreloadErrorHandler } from './chunkReload'
import { installErrorReporting } from './errorReport'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { AnnouncementBanner } from './components/AnnouncementBanner'
import { NewVersionBanner } from './components/NewVersionBanner'
import { TitleTooltips } from './components/TitleTooltips'

// 배포 직후 열어 둔 탭이 지워진 청크를 불러오지 못할 때: 일반 화면은 한 번 자동 새로고침, 응시 화면은 안내 배너
installPreloadErrorHandler()
// 처리하지 못한 오류를 우리 서버로 보내 백엔드 로그·지표·Slack 경보에서 본다(외부 수집 서비스 없이)
installErrorReporting()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <App />
        <AnnouncementBanner />
      </QueryClientProvider>
      <NewVersionBanner />
      <TitleTooltips />
    </AppErrorBoundary>
  </StrictMode>,
)
