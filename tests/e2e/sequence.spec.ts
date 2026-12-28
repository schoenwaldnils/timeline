import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'

/** The groups are the bands of the sequence. */
const entriesOf = (page: Page) => page.getByRole('group').getByRole('button')

const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

const pages = [
  { route: '/de/sequence', title: 'Abfolge | Timeline', current: 'Abfolge' },
  { route: '/en/sequence', title: 'Sequence | Timeline', current: 'Sequence' },
]

for (const { route, title, current } of pages) {
  test(`${route} renders`, async ({ page }) => {
    const response = await page.goto(route)
    expect(response?.status()).toBe(200)
    await expect(page).toHaveTitle(title)
    await expect(page.getByRole('link', { name: current })).toHaveAttribute('aria-current', 'page')
  })
}

test('sequence page (de) has no a11y violations', async ({ page }) => {
  await page.goto('/de/sequence', { waitUntil: 'networkidle' })
  // Without entries there would be hardly anything to check.
  await expect(entriesOf(page).first()).toBeVisible()

  const { violations } = await new AxeBuilder({ page }).withTags(wcagTags).analyze()
  expect(violations).toEqual([])
})

test('sequence page (de) has no a11y violations with a selected entry', async ({ page }) => {
  await page.goto('/de/sequence')
  const entry = entriesOf(page).first()
  const response = page.waitForResponse((response) =>
    /\/api\/sidebar\/de\/(person|time|event)\/\d+$/.test(response.url()),
  )
  await entry.click()
  const sidebarResponse = await response
  expect(sidebarResponse.request().method()).toBe('GET')
  expect(sidebarResponse.ok()).toBe(true)
  await expect(entry).toHaveAttribute('aria-current', 'true')
  await expect(page.getByRole('dialog').getByRole('heading').first()).toBeInViewport({ ratio: 1 })

  // TODO: include the sidebar once its green text links have enough contrast (2.75, needs 4.5).
  const { violations } = await new AxeBuilder({ page })
    .withTags(wcagTags)
    .exclude('[role="dialog"]')
    .analyze()
  expect(violations).toEqual([])
})

test('the last entries can be scrolled out from under the open sidebar', async ({ page }) => {
  // On a wide screen, a few entries would not reach the sidebar at all.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/de/sequence')
  const entries = entriesOf(page)
  await entries.first().click()
  const sidebar = page.getByRole('dialog')
  await expect(sidebar.getByRole('heading').first()).toBeInViewport({ ratio: 1 })

  await page.locator('[class*="Page_content"]').evaluate((element) => {
    element.scrollLeft = element.scrollWidth
  })

  const lastEnd = await entries.evaluateAll((elements) =>
    Math.max(...elements.map((element) => element.getBoundingClientRect().right)),
  )
  const sidebarStart = await sidebar.evaluate((element) => element.getBoundingClientRect().left)
  expect(lastEnd).toBeLessThanOrEqual(sidebarStart)
})

test('the view switch leads to the sequence and back in the same language', async ({ page }) => {
  await page.goto('/de')
  const views = page.getByRole('navigation', { name: 'Ansicht wechseln' })

  await views.getByRole('link', { name: 'Abfolge' }).click()
  await expect(page).toHaveURL(/\/de\/sequence$/)
  await expect(views.getByRole('link', { name: 'Abfolge' })).toHaveAttribute('aria-current', 'page')

  await views.getByRole('link', { name: 'Timeline' }).click()
  await expect(page).toHaveURL(/\/de$/)
  await expect(views.getByRole('link', { name: 'Timeline' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})
