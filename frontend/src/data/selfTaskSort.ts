// 자가진단 과제 목록(/tasks)의 정렬. 서버 목록을 화면에서 정렬하는 순수 함수라 화면 없이 테스트한다.

export type SortKey = 'tier' | 'popular' | 'rating'
export type SortDir = 'asc' | 'desc'

export const SORT_KEYS: SortKey[] = ['tier', 'popular', 'rating']
export const SORT_LABEL: Record<SortKey, string> = { tier: '티어순', popular: '인기순', rating: '평점순' }
export const DIR_LABEL: Record<SortDir, string> = { asc: '오름차순', desc: '내림차순' }

/** 티어순은 쉬운 티어부터(오름차순), 인기순과 평점순은 많은 쪽부터(내림차순)가 기본 방향이다 */
export const DEFAULT_DIR: Record<SortKey, SortDir> = { tier: 'asc', popular: 'desc', rating: 'desc' }
export const DEFAULT_SORT: SortKey = 'tier'

/** 낮은 티어가 앞(브론즈가 0, 챌린저가 6) */
const TIER_RANK: Record<string, number> = { BRONZE: 0, SILVER: 1, GOLD: 2, PLATINUM: 3, DIAMOND: 4, MASTER: 5, CHALLENGER: 6 }

/** 별점 평균을 믿는 최소 별점 수(서버도 3개 미만이면 평균을 주지 않는다) */
const MIN_STARS = 3

export type SortableTask = {
  title: string
  tier?: string | null
  ratedCount?: number
  people?: number
  averageStars?: number | null
  starCount?: number
}

export const isSortKey = (v: unknown): v is SortKey => v === 'tier' || v === 'popular' || v === 'rating'
export const isSortDir = (v: unknown): v is SortDir => v === 'asc' || v === 'desc'

/** 정렬 값. 없으면 null(배치 중 티어, 응시자 0, 평점 없음) */
function sortValue(t: SortableTask, key: SortKey): number | null {
  if (key === 'tier') return t.tier ? (TIER_RANK[t.tier] ?? null) : null
  if (key === 'popular') return t.people ? t.people : null
  if (t.averageStars == null) return null
  if (t.starCount != null && t.starCount < MIN_STARS) return null
  return t.averageStars
}

const byTitle = (a: SortableTask, b: SortableTask) => a.title.localeCompare(b.title, 'ko')

/**
 * 정렬한 새 배열. 값이 없는 과제는 방향과 상관없이 항상 맨 뒤, 동점은 제목 가나다순.
 * 티어순에서 같은 티어끼리는 방향과 상관없이 평가된 응시 수(ratedCount)가 많은 쪽이 먼저다.
 */
export function sortTasks<T extends SortableTask>(tasks: readonly T[], key: SortKey, dir: SortDir): T[] {
  const sign = dir === 'asc' ? 1 : -1
  return [...tasks].sort((a, b) => {
    const va = sortValue(a, key)
    const vb = sortValue(b, key)
    if (va == null || vb == null) {
      if (va != null) return -1
      if (vb != null) return 1
      return byTitle(a, b)
    }
    if (va !== vb) return (va - vb) * sign
    if (key === 'tier') {
      const rated = (b.ratedCount ?? 0) - (a.ratedCount ?? 0)
      if (rated !== 0) return rated
    }
    return byTitle(a, b)
  })
}

/** 정렬 버튼을 눌렀을 때: 켜진 버튼이면 방향만 뒤집고, 다른 버튼이면 그 정렬의 기본 방향으로 켠다 */
export function nextSort(current: { key: SortKey; dir: SortDir }, pressed: SortKey): { key: SortKey; dir: SortDir } {
  if (current.key === pressed) return { key: pressed, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  return { key: pressed, dir: DEFAULT_DIR[pressed] }
}
