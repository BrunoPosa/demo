import { expect, test } from '@playwright/test'

test('loads the Vuoro app shell', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle('Vuoro — Absence Recovery')
  await expect(page.getByRole('banner')).toContainText('Vuoro')
})
