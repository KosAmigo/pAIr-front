// 채팅 글이 영역 밖으로 나가지 않게 하는 클래스. 줄바꿈 없는 긴 단어·긴 코드 줄도 말풍선 안에서 줄을 바꾼다.
// min-w-0: flex 자식이 내용 폭 아래로 줄어들 수 있게 한다. [overflow-wrap:anywhere]: 최소 폭 계산에도 반영돼 넘침을 막는다.
export const CHAT_WRAP = 'min-w-0 max-w-full whitespace-pre-wrap break-words [overflow-wrap:anywhere]'
