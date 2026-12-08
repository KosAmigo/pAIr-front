import { describe, expect, it } from './expect.ts'
import { clearEntryInvite, entryUrlWithoutInvite, resolveEntryInvite } from '../../src/proctor/entryInvite.ts'

const mem = () => {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  }
}

describe('입장 토큰 보관', () => {
  it('주소의 토큰을 읽고 탭 저장소에 둔다', () => {
    const store = mem()
    expect(resolveEntryInvite('?invite=abc', store)).toBe('abc')
    expect(store.getItem('pair:entry-invite')).toBe('abc')
  })

  it('주소에서 지운 뒤(새로고침)에도 저장소의 토큰으로 입장이 유지된다', () => {
    const store = mem()
    resolveEntryInvite('?invite=abc', store)
    expect(resolveEntryInvite('', store)).toBe('abc')
  })

  it('새 링크로 들어오면 저장된 토큰을 새 것으로 바꾼다', () => {
    const store = mem()
    resolveEntryInvite('?invite=old', store)
    expect(resolveEntryInvite('?invite=new', store)).toBe('new')
    expect(resolveEntryInvite('', store)).toBe('new')
  })

  it('끝나서 지우면 주소에도 저장소에도 없는 상태가 된다', () => {
    const store = mem()
    resolveEntryInvite('?invite=abc', store)
    clearEntryInvite(store)
    expect(resolveEntryInvite('', store)).toBe(null)
  })

  it('저장소를 못 쓰면 이번 화면의 주소 값만 쓴다', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    }
    expect(resolveEntryInvite('?invite=abc', broken)).toBe('abc')
    expect(resolveEntryInvite('', broken)).toBe(null)
  })

  it('주소에서 토큰만 지우고 나머지 파라미터·해시는 남긴다', () => {
    expect(entryUrlWithoutInvite('/entry', '?invite=abc&x=1', '#h')).toBe('/entry?x=1#h')
    expect(entryUrlWithoutInvite('/entry', '?invite=abc', '')).toBe('/entry')
    expect(entryUrlWithoutInvite('/entry', '', '')).toBe(null)
  })
})
