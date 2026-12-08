import { ChevronLeft, ChevronRight } from 'lucide-react'

import { pageItems } from '../lib/pageRange'
import { Button } from './ui'
import { cx } from './cx'

interface PaginationProps {
  /** 지금 쪽, 서버와 같이 0부터 */
  page: number
  totalPages: number
  onChange: (page: number) => void
  /** 화면 읽기 프로그램이 읽는 이름. 한 화면에 쪽수 표시가 둘 이상이면 서로 다르게 준다 */
  label?: string
  className?: string
}

// 쪽 번호·생략 칸은 모두 같은 폭이라 쪽을 넘겨도 버튼 자리가 그대로다 (pageItems 가 칸 수를 고정)
const cell = 'w-9 px-0 tnum'

/** 목록 아래 쪽수 표시. 한 쪽뿐이면 그리지 않는다 */
export function Pagination({ page, totalPages, onChange, label = '페이지', className }: PaginationProps) {
  if (totalPages <= 1) return null
  const go = (next: number) => {
    if (next !== page && next >= 0 && next < totalPages) onChange(next)
  }
  return (
    <nav aria-label={label} className={cx('flex flex-wrap items-center justify-center gap-1', className)}>
      <Button variant="ghost" className="w-[76px]" disabled={page === 0} onClick={() => go(page - 1)}>
        <ChevronLeft size={16} aria-hidden /> 이전
      </Button>
      {pageItems(page, totalPages).map((item, i) =>
        item === 'gap' ? (
          <span key={`gap-${i}`} aria-hidden className={cx(cell, 'inline-flex h-9 items-center justify-center text-text-faint')}>
            …
          </span>
        ) : (
          <Button
            key={item}
            variant={item - 1 === page ? 'primary' : 'ghost'}
            className={cell}
            aria-label={`${item}쪽`}
            aria-current={item - 1 === page ? 'page' : undefined}
            onClick={() => go(item - 1)}
          >
            {item}
          </Button>
        ),
      )}
      <Button variant="ghost" className="w-[76px]" disabled={page + 1 >= totalPages} onClick={() => go(page + 1)}>
        다음 <ChevronRight size={16} aria-hidden />
      </Button>
    </nav>
  )
}
