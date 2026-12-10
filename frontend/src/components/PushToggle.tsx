import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing } from 'lucide-react'
import { disablePush, enablePush, pushConfigQuery, pushSubscribedQuery, pushSupported } from '../data/webPush'
import { errorMessage, queryKeys } from '../data/queryKeys'

/** 알림 패널 아래의 "브라우저 알림" 스위치. 브라우저가 웹 푸시를 못 쓰거나 서버에 키가 없으면 보이지 않는다 */
export function PushToggle() {
  const qc = useQueryClient()
  const supported = pushSupported()
  const config = useQuery({ ...pushConfigQuery(), enabled: supported })
  const subscribed = useQuery({ ...pushSubscribedQuery(), enabled: supported })
  const toggle = useMutation({
    mutationFn: async (turnOn: boolean) => {
      if (!turnOn) return disablePush()
      if (!config.data?.publicKey) throw new Error('이 서버는 브라우저 알림을 지원하지 않습니다.')
      return enablePush(config.data.publicKey)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.pushSubscribed }),
  })
  if (!supported || !config.data?.enabled) return null
  const on = subscribed.data === true
  return (
    <div className="shrink-0 border-t border-line px-4 py-2.5">
      <label className="flex cursor-pointer items-center gap-2 text-[13px] text-text">
        <BellRing size={14} aria-hidden className="text-text-muted" />
        <span className="flex-1">이 브라우저로 알림 받기</span>
        <input
          type="checkbox"
          role="switch"
          checked={on}
          disabled={toggle.isPending || subscribed.isPending}
          onChange={(e) => toggle.mutate(e.target.checked)}
          className="size-4 accent-brand"
        />
      </label>
      {toggle.isError && (
        <p role="alert" className="mt-1.5 text-[12px] leading-snug text-alert">
          {errorMessage(toggle.error)}
        </p>
      )}
    </div>
  )
}
