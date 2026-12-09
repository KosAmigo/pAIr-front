// 문제 건의함 요약 카드 데이터: 상태별 건수 (GET /api/admin/task-issues 한 건만 받아 전체 개수를 읽는다)
import { taskIssuesApi, type TaskIssueStatus } from '../api'
import { freshOnMount, queryKeys } from './queryKeys'

export const taskIssueCountQuery = (status: TaskIssueStatus) => ({
  queryKey: queryKeys.taskIssueCount(status),
  queryFn: () => taskIssuesApi.list({ status, page: 0, size: 1 }).then((p) => p.totalElements),
  ...freshOnMount,
})
