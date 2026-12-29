import { fireEvent, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'

import { ScrollContainerContext, useSavedScrollPosition } from '@/hooks/useSavedScrollPosition'

const KEY = 'test_scroll_position'

const renderInContainer = (container: HTMLElement | null) =>
  renderHook(() => useSavedScrollPosition(KEY), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <ScrollContainerContext value={container}>{children}</ScrollContainerContext>
    ),
  })

const positionOf = ({ scrollLeft, scrollTop }: HTMLElement) => ({
  left: scrollLeft,
  top: scrollTop,
})

const scroll = (container: HTMLElement, left: number, top: number) => {
  container.scrollLeft = left
  container.scrollTop = top
  fireEvent.scroll(container)
}

describe('useSavedScrollPosition', () => {
  let container: HTMLElement

  beforeEach(() => {
    window.localStorage.clear()
    container = document.createElement('div')
    // jsdom does not implement `scrollTo` on elements.
    container.scrollTo = ((position: { left: number; top: number }) => {
      container.scrollLeft = position.left
      container.scrollTop = position.top
    }) as typeof container.scrollTo
  })

  it.each([
    { left: 120, top: 40 },
    { left: 120, top: 0 },
    { left: 0, top: 40 },
  ])('restores $left/$top', (position) => {
    window.localStorage.setItem(KEY, JSON.stringify(position))
    renderInContainer(container)
    expect(positionOf(container)).toEqual(position)
  })

  it('saves the position on scroll, including the way back to the start', () => {
    renderInContainer(container)

    scroll(container, 120, 40)
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual({ left: 120, top: 40 })

    scroll(container, 0, 0)
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual({ left: 0, top: 0 })
  })

  it.each(['{broken', 'null', '5', '[]', '{"left":120}', '{"left":"120","top":40}'])(
    'ignores the damaged value %s',
    (value) => {
      window.localStorage.setItem(KEY, value)
      renderInContainer(container)
      expect(positionOf(container)).toEqual({ left: 0, top: 0 })
    },
  )

  it('stops saving after the view is gone', () => {
    const { unmount } = renderInContainer(container)
    unmount()
    scroll(container, 120, 40)
    expect(window.localStorage.getItem(KEY)).toBeNull()
  })

  it('does nothing without a container', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ left: 120, top: 40 }))
    expect(() => renderInContainer(null)).not.toThrow()
  })

  it('restores the position once the container appears', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ left: 120, top: 40 }))
    let current: HTMLElement | null = null
    const { rerender } = renderHook(() => useSavedScrollPosition(KEY), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ScrollContainerContext value={current}>{children}</ScrollContainerContext>
      ),
    })

    current = container
    rerender()
    expect(positionOf(container)).toEqual({ left: 120, top: 40 })
  })
})
