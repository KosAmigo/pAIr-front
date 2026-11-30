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
