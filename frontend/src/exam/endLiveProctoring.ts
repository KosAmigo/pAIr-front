import { camHub } from '../proctor/camHub.ts'
import { clearLiveExam } from '../proctor/liveExam.ts'

export async function endLiveProctoring() {
  clearLiveExam()
  await camHub.stop()
}
