/** 서버가 준 웹 푸시 공개 키(URL-safe base64)를 브라우저의 구독 요청이 받는 바이트로 바꾼다 */
export const vapidKeyBytes = (key: string) => {
  const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}
