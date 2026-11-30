import { useEffect } from 'react'
import { acquireBodyScrollLock, releaseBodyScrollLock } from '../../../../lib/modalStack.js'

export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return
    acquireBodyScrollLock()
    return () => {
      releaseBodyScrollLock()
    }
  }, [active])
}
