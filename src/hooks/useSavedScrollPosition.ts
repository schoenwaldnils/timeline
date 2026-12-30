import { createContext, useContext, useLayoutEffect } from 'react'

import { Coordinates } from '@/@types/Scroll'

/**
 * The element that scrolls the current view, or `null` until it is in the DOM. It is the element
 * and not a ref, so a view that mounts together with its container still learns about it.
 */
export const ScrollContainerContext = createContext<HTMLElement | null>(null)

const isCoordinates = (value: unknown): value is Coordinates =>
  typeof value === 'object' &&
  value !== null &&
  'left' in value &&
  'top' in value &&
  Number.isFinite(value.left) &&
  Number.isFinite(value.top)

const readPosition = (storageKey: string): Coordinates | null => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null')
    return isCoordinates(value) ? value : null
  } catch {
    return null
  }
}

/**
 * Restores the scroll position saved under `storageKey` and saves it whenever the user scrolls.
 * Call it in the view itself: its content has to be in the DOM to scroll to a position.
 */
export const useSavedScrollPosition = (storageKey: string): void => {
  const container = useContext(ScrollContainerContext)

  useLayoutEffect(() => {
    if (!container) return

    const position = readPosition(storageKey)
    if (position) container.scrollTo({ ...position, behavior: 'instant' })

    const savePosition = () => {
      const { scrollLeft: left, scrollTop: top } = container
      window.localStorage.setItem(storageKey, JSON.stringify({ left, top }))
    }

    container.addEventListener('scroll', savePosition, { passive: true })
    return () => container.removeEventListener('scroll', savePosition)
  }, [container, storageKey])
}
