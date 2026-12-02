import { expect, test } from '@playwright/test'

test('reports Anna’s Thursday absence from the scenario menu and keeps the draft after a reload', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('region', { name: 'Demo scenarios' }).getByRole('button', { name: 'Anna is sick on Thursday' }).click()
  const dialog = page.getByRole('dialog', { name: 'Report absence' })
  await expect(dialog.getByLabel('Employee')).toHaveValue('E-01')
  await expect(dialog.getByLabel('Start date')).toHaveValue('2026-12-10')
  await dialog.getByRole('button', { name: 'Save absence' }).click()

  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveText('Recovery')
  await expect(heading).toBeFocused()
  const thursday = page.getByRole('region', { name: 'Thu 10.12.' })
  await expect(thursday.getByRole('listitem')).toHaveCount(2)
  await expect(thursday.getByRole('listitem').nth(0)).toContainText('Hannele Rantanen')
  await expect(thursday.getByRole('listitem').nth(1)).toContainText('Olli Saarinen')

  await page.reload()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Recovery' }).click()
  await expect(page.getByText('R-001')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Thu 10.12.' }).getByRole('listitem')).toHaveCount(2)
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Schedule' }).click()
  await expect(page.getByRole('button', { name: '2 need attention' })).toBeVisible()
})
