export const CHOICE_BASE =
  'border-2 transition-[border-color,background-color,color,box-shadow] duration-150 outline-none focus-visible:ring-4 focus-visible:ring-brand/30'
export const CHOICE_OFF = 'border-line-strong bg-panel-raised text-text hover:border-brand/60 hover:bg-brand-dim focus-visible:border-brand'
export const CHOICE_ON = 'border-brand bg-brand-dim text-brand'

export const choiceClass = (on: boolean) => `${CHOICE_BASE} ${on ? CHOICE_ON : CHOICE_OFF}`
