// MMR 랭킹 화면 데이터 (GET /api/rankings). 페이지를 넘기는 동안 이전 쪽을 그대로 보여 준다
import { keepPreviousData } from '@tanstack/react-query'
import { api, type TierName } from '../api'
import { freshOnMount, queryKeys } from './queryKeys'

/** 리포트의 MMR 변화. 채점 직후엔 반영이 몇 초 늦을 수 있어 PENDING 이면 3초마다 다섯 번까지 다시 본다 */
export const attemptRatingQuery = (attemptId: string) => ({
  queryKey: queryKeys.attemptRating(attemptId),
  queryFn: () => api.attemptRating(attemptId),
  ...freshOnMount,
  retry: false,
  refetchInterval: (query: { state: { data?: { status: string }; dataUpdateCount: number } }) =>
    query.state.data?.status === 'PENDING' && query.state.dataUpdateCount < 6 ? 3000 : false,
})

/** 과제별 최고점 랭킹. 과제를 바꾸거나 페이지를 넘기는 동안 이전 쪽을 그대로 보여 준다 */
export const taskRankingQuery = (taskId: string, page: number, season: number | null = null) => ({
  queryKey: queryKeys.taskRanking(taskId, season, page),
  queryFn: () => api.taskRanking(taskId, page, 50, season ?? undefined),
  ...freshOnMount,
  enabled: !!taskId,
  placeholderData: keepPreviousData,
})

/** 과제 고르기용 목록(정의는 받지 않는다) */
export const taskListQuery = {
  queryKey: queryKeys.taskList,
  queryFn: () => api.taskList(),
  staleTime: 60_000,
}

/** 끝난 시즌 목록(시즌 고르기). 시즌은 3주마다 바뀌므로 자주 다시 받지 않는다 */
export const rankingSeasonsQuery = {
  queryKey: queryKeys.rankingSeasons,
  queryFn: () => api.rankingSeasons(),
  staleTime: 5 * 60_000,
}

/** 끝난 시즌 하나의 최종 순위 */
export const seasonRankingQuery = (season: number, page: number) => ({
  queryKey: queryKeys.seasonRanking(season, page),
  queryFn: () => api.seasonRanking(season, page, 50),
  ...freshOnMount,
  placeholderData: keepPreviousData,
})

export const rankingQuery = (page: number) => ({
  queryKey: queryKeys.rankings(page),
  queryFn: () => api.rankings(page, 50),
  ...freshOnMount,
  placeholderData: keepPreviousData,
})

/** 티어 이름과 표시 색(점·테두리에만 쓰고 글자는 본문 색) */
export const TIERS: Record<TierName, { label: string; color: string }> = {
  CHALLENGER: { label: '챌린저', color: '#e8590c' },
  MASTER: { label: '마스터', color: '#9c36b5' },
  DIAMOND: { label: '다이아몬드', color: '#3b5bdb' },
  PLATINUM: { label: '플래티넘', color: '#0c8599' },
  GOLD: { label: '골드', color: '#e0a100' },
  SILVER: { label: '실버', color: '#868e96' },
  BRONZE: { label: '브론즈', color: '#a0522d' },
}
