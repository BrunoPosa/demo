import { expect, test } from '@playwright/test'

test('recovers Anna’s Thursday with a changed candidate and shows the new cleaner in the schedule', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('region', { name: 'Demo scenarios' }).getByRole('button', { name: 'Anna is sick on Thursday' }).click()
  const dialog = page.getByRole('dialog', { name: 'Report absence' })
  await expect(dialog.getByLabel('Employee')).toHaveValue('E-01')
  await dialog.getByRole('button', { name: 'Save absence' }).click()

  const customerA = page.getByRole('listitem', { name: 'Hannele Rantanen', exact: true })
  const customerB = page.getByRole('listitem', { name: 'Olli Saarinen', exact: true })
  await expect(customerA.getByRole('group', { name: 'Plan outcome' })).toContainText('Proposed: Mika Korhonen')
  await expect(customerB.getByRole('group', { name: 'Plan outcome' })).toContainText('Proposed: Sofia Nieminen')
  await customerB.getByText(/cleaners cannot take this job/).click()
  await expect(customerB.getByRole('row', { name: /Laura Mäkelä/ })).toContainText('Available only until 13:00 on Thursdays')

  await customerB.getByRole('button', { name: 'Choose Juha Laine' }).click()
  await expect(customerB.getByRole('group', { name: 'Plan outcome' })).toContainText('Proposed: Juha Laine')
  const timeline = page.getByRole('region', { name: /Recovery timeline/ })
  await expect(timeline.getByRole('list', { name: 'Juha Laine' }).getByRole('listitem', { name: '12:15–15:15, Olli Saarinen, Proposed' })).toBeVisible()

  await page.getByRole('button', { name: 'Approve 2 changes' }).click()
  const confirmation = page.getByRole('alertdialog', { name: 'Approve 2 changes?' })
  await confirmation.getByRole('button', { name: 'Approve 2 changes' }).click()

  const summary = page.getByRole('region', { name: 'Change summary' })
  await expect(summary).toContainText('Anna Virtanen → Juha Laine')
  await expect(summary).toContainText('Anna Virtanen → Mika Korhonen')

  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Schedule' }).click()
  const juhaRow = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Juha Laine/ }) })
  const reassigned = juhaRow.getByRole('button', { name: 'Olli Saarinen, 12:15–15:15, Reassigned' })
  await expect(reassigned).toBeVisible()
  await expect(reassigned).toContainText('Originally Anna Virtanen')
  await expect(page.getByRole('button', { name: 'Nothing needs attention' })).toBeVisible()

  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'History' }).click()
  await page.getByRole('button', { name: /^R-001 / }).click()
  const notifications = page.getByRole('region', { name: /^Notifications for Olli Saarinen/ })
  const newCleaner = notifications.getByRole('listitem', { name: 'Juha Laine, New cleaner' })
  await expect(newCleaner).toContainText('Simulated — sent')
  await newCleaner.getByRole('button', { name: /Read message/ }).click()
  await expect(newCleaner).toContainText('Olli Saarinen')
  await expect(notifications.getByRole('listitem', { name: 'Olli Saarinen, Customer' })).toBeVisible()
  await expect(notifications.getByRole('listitem', { name: 'Anna Virtanen, Absent cleaner' })).toBeVisible()
})
