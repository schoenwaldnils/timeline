import AxeBuilder from '@axe-core/playwright'

import { expect, test } from './fixtures'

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
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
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
