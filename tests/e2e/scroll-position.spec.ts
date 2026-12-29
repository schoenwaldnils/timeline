import type { Locator, Page } from '@playwright/test'

import { expect, test } from './fixtures'

type Position = { left: number; top: number }

const views = [
  { name: 'Timeline', route: '/de', key: 'user_scroll_position_timeline' },
  { name: 'Sequence', route: '/de/sequence', key: 'user_scroll_position_sequence' },
]

const containerOf = (page: Page) => page.locator('[class*="Page_content"]')

const readPosition = (container: Locator): Promise<Position> =>
  container.evaluate(({ scrollLeft, scrollTop }) => ({ left: scrollLeft, top: scrollTop }))

/** Waits until the view has rendered, because it only loads in the browser. */
const waitForView = async (page: Page) => {
  await expect(page.getByRole('button', { name: 'Königreich' }).first()).toBeAttached()
}

const openView = async (page: Page, route: string) => {
  await page.goto(route)
  await waitForView(page)
}

const reload = async (page: Page) => {
  await page.reload()
  await waitForView(page)
}

/** Scrolls and waits for the scroll event, which browsers send with the next frame. */
const scrollTo = async (page: Page, { left, top }: Position) => {
  await containerOf(page).evaluate(
    (element, position) =>
      new Promise<void>((resolve) => {
        element.addEventListener('scroll', () => requestAnimationFrame(() => resolve()), {
          once: true,
        })
        element.scrollLeft = position.left
        element.scrollTop = position.top
      }),
    { left, top },
  )
  // Fails if the view is too small to scroll that far, which would make the test meaningless.
  expect(await readPosition(containerOf(page))).toEqual({ left, top })
}

// Small enough that the few sample entries can be scrolled on both axes.
test.use({ viewport: { width: 390, height: 140 } })

for (const { name, route, key } of views) {
  test.describe(name, () => {
    test('a reload restores both axes', async ({ page }) => {
      await openView(page, route)
      await scrollTo(page, { left: 120, top: 24 })

      await reload(page)
      await expect.poll(() => readPosition(containerOf(page))).toEqual({ left: 120, top: 24 })
    })

    test('a reload restores a position on one axis only', async ({ page }) => {
      await openView(page, route)
      await scrollTo(page, { left: 120, top: 0 })

      await reload(page)
      await expect.poll(() => readPosition(containerOf(page))).toEqual({ left: 120, top: 0 })
    })

    test('a view scrolled back to the start stays there', async ({ page }) => {
      await openView(page, route)
      await scrollTo(page, { left: 120, top: 24 })
      await scrollTo(page, { left: 0, top: 0 })

      await reload(page)
      expect(await readPosition(containerOf(page))).toEqual({ left: 0, top: 0 })
    })

    test('a new tab restores the position', async ({ page, context }) => {
      await openView(page, route)
      await scrollTo(page, { left: 120, top: 24 })
      await page.close()

      const newTab = await context.newPage()
      await openView(newTab, route)
      await expect.poll(() => readPosition(containerOf(newTab))).toEqual({ left: 120, top: 24 })
    })

    test('a damaged saved value is ignored', async ({ page }) => {
      const errors: Error[] = []
      page.on('pageerror', (error) => errors.push(error))
      await openView(page, route)
      await page.evaluate((storageKey) => localStorage.setItem(storageKey, '{broken'), key)

      await reload(page)
      expect(await readPosition(containerOf(page))).toEqual({ left: 0, top: 0 })
      expect(errors).toEqual([])
    })

    test('a position beyond the content ends at its edge', async ({ page }) => {
      await openView(page, route)
      await page.evaluate(
        (storageKey) =>
          localStorage.setItem(storageKey, JSON.stringify({ left: 999_999, top: 999_999 })),
        key,
      )

      await reload(page)
      const end = await containerOf(page).evaluate((element) => ({
        left: element.scrollWidth - element.clientWidth,
        top: element.scrollHeight - element.clientHeight,
      }))
      expect(end.left).toBeGreaterThan(0)
      expect(end.top).toBeGreaterThan(0)
      await expect.poll(() => readPosition(containerOf(page))).toEqual(end)
    })
  })
}

test('a reload restores a position that only exists when zoomed in', async ({ page }) => {
  await openView(page, '/de')
  await page.evaluate(() => localStorage.setItem('user_selected_scale', '10'))
  await reload(page)
  // Far beyond the width of the Timeline at the default zoom (6600px).
  await scrollTo(page, { left: 20_000, top: 24 })

  await reload(page)
  await expect.poll(() => readPosition(containerOf(page))).toEqual({ left: 20_000, top: 24 })
})

test('each view keeps its own position when switching between them', async ({ page }) => {
  const switchTo = async (name: string, url: RegExp) => {
    await page.getByRole('link', { name }).click()
    await expect(page).toHaveURL(url)
    await expect(page.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await waitForView(page)
  }

  await openView(page, '/de')
  await scrollTo(page, { left: 120, top: 24 })

  await switchTo('Abfolge', /\/de\/sequence$/)
  expect(await readPosition(containerOf(page))).toEqual({ left: 0, top: 0 })
  await scrollTo(page, { left: 60, top: 12 })

  await switchTo('Timeline', /\/de$/)
  await expect.poll(() => readPosition(containerOf(page))).toEqual({ left: 120, top: 24 })

  await switchTo('Abfolge', /\/de\/sequence$/)
  await expect.poll(() => readPosition(containerOf(page))).toEqual({ left: 60, top: 12 })
})
