import { useEffect, useState } from 'react'

/** A counter that advances on a timer, holding at zero for people who prefer reduced motion. */
export function useStep(animate: boolean, interval: number): number {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setStep((s) => s + 1), interval)
    return () => clearInterval(timer)
  }, [animate, interval])
  return step
}
