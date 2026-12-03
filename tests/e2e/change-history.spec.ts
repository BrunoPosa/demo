import { expect, test, type Page } from '@playwright/test'

function mainNav(page: Page, name: string) {
  return page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })
}

async function expandFirstRecovery(page: Page) {
  const toggle = page.getByRole('button', { name: /^R-001 / })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  return page.getByRole('region', { name: /^Notifications for Anu Hyvönen/ })
}

test('records the unresolved Wednesday job in History and follows it up from Needs attention', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('region', { name: 'Demo scenarios' }).getByRole('button', { name: 'Ville is sick on Wednesday' }).click()
  await page.getByRole('dialog', { name: 'Report absence' }).getByRole('button', { name: 'Save absence' }).click()
  await page.getByRole('button', { name: 'Approve 1 change' }).click()
  await page.getByRole('alertdialog', { name: 'Approve 1 change?' }).getByRole('button', { name: 'Approve 1 change' }).click()
  await expect(page.getByRole('region', { name: 'Change summary' })).toContainText('Unresolved')

  await mainNav(page, 'History').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Change History')
  let notifications = await expandFirstRecovery(page)
  const customer = notifications.getByRole('listitem', { name: 'Anu Hyvönen, Customer' })
  await expect(customer).toContainText('Simulated — sent')
  await customer.getByRole('button', { name: /Read message/ }).click()
  await expect(customer).toContainText('customer service will be in touch')
  await expect(notifications.getByRole('listitem', { name: /New cleaner/ })).toHaveCount(0)
  await expect(notifications.getByRole('listitem', { name: 'Ville Lindholm, Absent cleaner' })).toBeVisible()

  await page.reload()
  await mainNav(page, 'History').click()
  notifications = await expandFirstRecovery(page)
  await expect(notifications.getByRole('listitem', { name: 'Anu Hyvönen, Customer' })).toBeVisible()

  await mainNav(page, 'Schedule').click()
  const rail = page.getByRole('complementary', { name: /Needs attention/ })
  await rail.getByRole('button', { name: /Anu Hyvönen · 10:00–13:00/ }).click()
  await rail.getByRole('button', { name: 'Find replacement' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Recovery')
  await expect(page.getByText('Recovery R-002 · Draft · Follow-up to R-001')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Wed 9.12.' }).getByRole('listitem', { name: 'Anu Hyvönen', exact: true })).toBeVisible()
})
