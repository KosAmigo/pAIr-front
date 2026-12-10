// 브라우저 알림(웹 푸시): 이 브라우저를 서버에 등록·해제하고 현재 상태를 읽는다. 서비스 워커는 public/sw.js
import { call } from '../api'
import { vapidKeyBytes } from '../lib/vapidKey'
import { queryKeys } from './queryKeys'

export type PushConfig = { enabled: boolean; publicKey: string | null }

const SW_URL = '/sw.js'

export const pushApi = {
  config: () => call<PushConfig>('GET', '/api/push/config'),
  subscribe: (sub: PushSubscriptionJSON) => call<void>('POST', '/api/push/subscriptions', sub),
  unsubscribe: (endpoint: string) => call<void>('POST', '/api/push/subscriptions/remove', { endpoint }),
}

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export const pushConfigQuery = () => ({ queryKey: queryKeys.pushConfig, queryFn: pushApi.config, staleTime: 5 * 60_000 })

const currentSubscription = async () => {
  const reg = await navigator.serviceWorker.getRegistration(SW_URL)
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** 이 브라우저가 이미 등록돼 있는지(알림 권한을 거두면 등록도 풀린 것으로 본다) */
export const pushSubscribedQuery = () => ({
  queryKey: queryKeys.pushSubscribed,
  queryFn: async () => pushSupported() && Notification.permission === 'granted' && (await currentSubscription()) !== null,
  staleTime: 0,
})

export async function enablePush(publicKey: string) {
  if (Notification.permission === 'denied')
    throw new Error('브라우저에서 이 사이트의 알림이 차단되어 있습니다. 주소창의 사이트 설정에서 허용해 주세요.')
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('알림을 허용해야 받을 수 있습니다.')
  const reg = await navigator.serviceWorker.register(SW_URL)
  await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKeyBytes(publicKey) }))
  await pushApi.subscribe(sub.toJSON())
}

export async function disablePush() {
  const sub = await currentSubscription()
  if (!sub) return
  await pushApi.unsubscribe(sub.endpoint)
  await sub.unsubscribe()
}
