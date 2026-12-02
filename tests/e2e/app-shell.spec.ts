import { expect, test } from '@playwright/test'

test('loads the Vuoro app shell on the Schedule view', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle('Vuoro — Absence Recovery')
  await expect(page.getByRole('banner')).toContainText('Vuoro')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Schedule')
})

test('switches views from the main navigation', async ({ page }) => {
  await page.goto('/')
  const mainNav = page.getByRole('navigation', { name: 'Main' })
  const heading = page.getByRole('heading', { level: 1 })

  await mainNav.getByRole('button', { name: 'Recovery' }).click()
  await expect(heading).toHaveText('Recovery')
  await expect(mainNav.getByRole('button', { name: 'Recovery' })).toHaveAttribute('aria-current', 'page')
  await expect(mainNav.getByRole('button', { name: 'Schedule' })).not.toHaveAttribute('aria-current')

  await mainNav.getByRole('button', { name: 'History' }).click()
  await expect(heading).toHaveText('Change History')
  await expect(mainNav.getByRole('button', { name: 'History' })).toHaveAttribute('aria-current', 'page')

  await mainNav.getByRole('button', { name: 'Schedule' }).click()
  await expect(heading).toHaveText('Schedule')
  await expect(mainNav.getByRole('button', { name: 'Schedule' })).toHaveAttribute('aria-current', 'page')
})
