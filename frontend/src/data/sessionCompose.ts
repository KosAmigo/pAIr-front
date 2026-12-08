import { useQuery } from '@tanstack/react-query'
import { consoleApi, type ComposeOptions, type ConsoleTaskSummary } from '../consoleApi'
import type { ComposeTask } from './composeSlots'
import { queryKeys } from './queryKeys'

/**
 * 빠른 구성 선택지. 서버에 아직 없거나(404) 모양이 다르면 실패로 보고 화면은 직접 고르기만 보여 준다.
 * 다시 시도하지 않는다(늦게 배포된 서버를 기다리며 화면이 느려지지 않게).
 */
export const sessionComposeOptionsQuery = {
  queryKey: queryKeys.sessionComposeOptions,
  queryFn: async (): Promise<ComposeOptions> => {
    const o = await consoleApi.composeOptions()
    if (!o || !Array.isArray(o.jobs) || !Array.isArray(o.totals) || !Array.isArray(o.focuses) || !o.slots)
      throw new Error('빠른 구성을 쓸 수 없습니다')
    return o
  },
  retry: false,
  staleTime: 5 * 60_000,
}

export function useSessionComposeOptions() {
  return useQuery(sessionComposeOptionsQuery)
}

/** 빠른 구성이 고른 과제를 선택 목록(과제 요약 모양)으로 바꾼다. 과제 목록에 없을 때 대신 쓴다 */
export function composeTaskToSummary(t: ComposeTask): ConsoleTaskSummary {
  return {
    id: t.id,
    type: t.track === 'DEV' ? 'dev' : 'biz',
    title: t.title,
    minutes: t.minutes,
    usage: 'LIVE',
    parentId: null,
    status: 'OPEN',
    publishedAt: null,
    updatedAt: null,
    track: t.track,
    summary: t.summary,
    format: t.format,
    competencies: t.competencies,
    otherCompanyUses: t.otherCompanyUses,
    usedByMyCompany: t.usedByMyCompany,
    exposure: t.exposure,
    exposureCompanies: t.exposureCompanies,
  }
}
