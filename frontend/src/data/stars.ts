// 과제 별점 데이터: 리포트에서 주는 별점 상태와, 과제 카드의 별을 눌렀을 때 뜨는 팝업(점수 구간별 평균)
import { api } from '../api'
import { freshOnMount, queryKeys } from './queryKeys'

export const attemptStarsQuery = (attemptId: string) => ({
  queryKey: queryKeys.attemptStars(attemptId),
  queryFn: () => api.attemptStars(attemptId),
  ...freshOnMount,
  retry: false,
})

export const taskStarsQuery = (taskId: string) => ({
  queryKey: queryKeys.taskStars(taskId),
  queryFn: () => api.taskStars(taskId),
  ...freshOnMount,
  enabled: !!taskId,
})
