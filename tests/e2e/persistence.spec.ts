import { expect, test, type Page } from '@playwright/test'

function mainNav(page: Page, name: string) {
  return page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })
}

function mikaReassignedBlock(page: Page) {
  const mikaRow = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Mika Korhonen/ }) })
  return mikaRow.getByRole('button', { name: /Hannele Rantanen, .*, Reassigned/ })
}

test('keeps an approved recovery after reload and restores the seed on Reset demo', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('region', { name: 'Demo scenarios' }).getByRole('button', { name: 'Anna is sick on Thursday' }).click()
  await page.getByRole('dialog', { name: 'Report absence' }).getByRole('button', { name: 'Save absence' }).click()
  await page.getByRole('button', { name: 'Approve 2 changes' }).click()
  await page.getByRole('alertdialog', { name: 'Approve 2 changes?' }).getByRole('button', { name: 'Approve 2 changes' }).click()
  await expect(page.getByRole('region', { name: 'Change summary' })).toBeVisible()

  await page.reload()
  await expect(mikaReassignedBlock(page)).toContainText('Originally Anna Virtanen')
  await mainNav(page, 'History').click()
  await page.getByRole('button', { name: /^R-001 / }).click()
  await expect(page.getByRole('listitem', { name: 'Mika Korhonen, New cleaner' })).toBeVisible()

  await page.getByRole('button', { name: 'Restore demo data' }).click()
  const confirmation = page.getByRole('alertdialog', { name: 'Restore demo data?' })
  await expect(confirmation).toContainText('All current changes will be lost')
  await confirmation.getByRole('button', { name: 'Restore demo data' }).click()

  await expect(page.getByRole('heading', { name: 'No recoveries yet' })).toBeVisible()
  await mainNav(page, 'Schedule').click()
  await expect(mikaReassignedBlock(page)).toHaveCount(0)
  const annaRow = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Anna Virtanen/ }) })
  await expect(annaRow.getByRole('button', { name: /^Hannele Rantanen, .*, Assigned$/ })).toBeVisible()

  await page.reload()
  await mainNav(page, 'History').click()
  await expect(page.getByRole('heading', { name: 'No recoveries yet' })).toBeVisible()
})
