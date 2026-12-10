// 웹 푸시 서비스 워커: 푸시를 받으면 알림을 띄우고, 누르면 앱의 해당 화면(같은 사이트 안 경로)을 연다.
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    // JSON 이 아니면 기본 문구로 띄운다
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'pAIr', {
      body: data.body || '',
      icon: '/favicon.svg',
      data: { link: data.link || '' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const link = event.notification.data && event.notification.data.link
  // 같은 사이트 안 경로만 연다(//host 같은 바깥 주소는 홈으로)
  const path = typeof link === 'string' && link.startsWith('/') && !link.startsWith('//') ? link : '/'
  const url = new URL(path, self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => 'focus' in w)
      if (open) return open.focus().then((w) => (w && 'navigate' in w ? w.navigate(url) : undefined))
      return self.clients.openWindow(url)
    }),
  )
})
