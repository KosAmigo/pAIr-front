import { createContext, useContext } from 'react'

export const StageContext = createContext(false)
export const useOnStage = () => useContext(StageContext)
