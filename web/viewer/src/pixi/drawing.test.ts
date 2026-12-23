import { describe, expect, it, vi } from 'vitest'
import { holdDrawing, register } from './drawing'

const stage = () => ({ start: vi.fn(), stop: vi.fn() })

describe('holdDrawing', () => {
  it('stops and restarts stages, including ones that arrive while held', () => {
    const early = stage()
    const forget = register(early)

    holdDrawing(true)
    const late = stage()
    const forgetLate = register(late)

    expect(early.stop).toHaveBeenCalledOnce()
    expect(late.stop).toHaveBeenCalledOnce()

    forget()
    holdDrawing(false)

    expect(early.start).not.toHaveBeenCalled()
    expect(late.start).toHaveBeenCalledOnce()
    forgetLate()
  })
})
