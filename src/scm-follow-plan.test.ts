import { describe, it, expect } from 'vitest'
import { planScmFollow } from './scm-follow-plan'

const open = (...roots: string[]): Set<string> => new Set(roots)

describe('planScmFollow', () => {
  it('opens and owns a repo that is not open yet', () => {
    expect(planScmFollow({ targetRoot: 'a', ownedRoot: null, openRoots: open('ws') })).toEqual({
      open: 'a',
      close: null,
      nextOwned: 'a'
    })
  })

  it('never owns (so never closes) a repo that was already open, e.g. a workspace folder', () => {
    expect(planScmFollow({ targetRoot: 'ws', ownedRoot: null, openRoots: open('ws') })).toEqual({
      open: null,
      close: null,
      nextOwned: null
    })
  })

  it('swaps the owned repo when switching to another outside repo', () => {
    expect(planScmFollow({ targetRoot: 'b', ownedRoot: 'a', openRoots: open('ws', 'a') })).toEqual({
      open: 'b',
      close: 'a',
      nextOwned: 'b'
    })
  })

  it('closes the owned repo when switching to a workspace repo', () => {
    expect(planScmFollow({ targetRoot: 'ws', ownedRoot: 'a', openRoots: open('ws', 'a') })).toEqual({
      open: null,
      close: 'a',
      nextOwned: null
    })
  })

  it('does nothing when another terminal is in the same owned repo', () => {
    expect(planScmFollow({ targetRoot: 'a', ownedRoot: 'a', openRoots: open('ws', 'a') })).toEqual({
      open: null,
      close: null,
      nextOwned: 'a'
    })
  })

  it('closes the owned repo when no terminal is active or following is off', () => {
    expect(planScmFollow({ targetRoot: null, ownedRoot: 'a', openRoots: open('ws', 'a') })).toEqual({
      open: null,
      close: 'a',
      nextOwned: null
    })
  })

  it('reopens (rather than skips) an owned repo the user already closed by hand', () => {
    expect(planScmFollow({ targetRoot: 'a', ownedRoot: 'a', openRoots: open('ws') })).toEqual({
      open: 'a',
      close: null,
      nextOwned: 'a'
    })
  })

  it('never closes an owned repo that is no longer open', () => {
    expect(planScmFollow({ targetRoot: 'b', ownedRoot: 'a', openRoots: open('ws') }).close).toBeNull()
  })
})
