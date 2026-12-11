// 개발 전용 진입점 (/lab-proctor-v2-supervisor.html). 빌드 입력(index.html)에 없어서 배포물에 들어가지 않는다.
// StrictMode 를 쓰지 않는다: setState 갱신 함수가 두 번 돌면 가변 RuleEngine 이 경고를 한 번 삼킨다.
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '../../index.css'
import SupervisorLab from './SupervisorLab.tsx'

createRoot(document.getElementById('root')!).render(<SupervisorLab />)
