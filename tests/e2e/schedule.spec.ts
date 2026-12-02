import { expect, test } from '@playwright/test'

test('opens the demo week with Anna Virtanen’s Thursday appointments', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { level: 2, name: '7.12.2026 – 13.12.2026' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Thu 10.12.' })).toBeVisible()
  const annaRow = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Anna Virtanen/ }) })
  await expect(annaRow.getByRole('button', { name: 'Hannele Rantanen, 08:30–11:30, Assigned' })).toBeVisible()
  await expect(annaRow.getByRole('button', { name: 'Olli Saarinen, 12:15–15:15, Assigned' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nothing needs attention' })).toBeVisible()
})

test('moves between the seeded weeks', async ({ page }) => {
  await page.goto('/')
  const previous = page.getByRole('button', { name: 'Previous week' })
  const next = page.getByRole('button', { name: 'Next week' })

  await next.click()
  await expect(page.getByRole('columnheader', { name: 'Mon 14.12.' })).toBeVisible()
  await expect(next).toBeDisabled()

  await previous.click()
  await previous.click()
  await expect(page.getByRole('columnheader', { name: 'Mon 30.11.' })).toBeVisible()
  await expect(previous).toBeDisabled()

  await page.reload()
  await expect(page.getByRole('columnheader', { name: 'Mon 30.11.' })).toBeVisible()
})
