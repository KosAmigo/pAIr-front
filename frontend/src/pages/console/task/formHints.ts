import type { BatchHours, GenUsage } from '../../../data/taskGen'
import { USAGES } from './formConsts'

export const usageHint = (u: GenUsage) => USAGES.find((x) => x.value === u)?.desc ?? ''

/** 마감 설명: 고른 시간에 맞춰 바뀐다 */
export const deadlineHint = (h: BatchHours) => `최대 ${h}시간 기다리고, 그때까지 안 끝난 호출은 즉시 호출로 바꿔요`
