import { camHub } from '../proctor/camHub.ts'
import { clearEntryInvite } from '../proctor/entryInvite.ts'
import { clearLiveExam } from '../proctor/liveExam.ts'

export async function endLiveProctoring() {
  clearLiveExam()
  clearEntryInvite()
  await camHub.stop()
}
