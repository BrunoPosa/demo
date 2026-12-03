import { useAppState } from '@/app/use-app-state'
import { CustomerName } from '@/components/shared/customer-name'
import { ConfirmDeleteButton } from '@/components/shared/confirm-delete-button'
import { EmptyRecords } from '@/components/shared/empty-records'
import { deleteCustomer, deleteCustomerImpact } from '@/domain/commands/delete'
import { AREA_LABEL, PET_LABEL, type Customer, type Property } from '@/domain/model'
import { plural } from '@/lib/utils'

function petsLabel(property: Property): string {
  return property.pets.map(({ type, count }) => `${count} ${count === 1 ? PET_LABEL[type].one : PET_LABEL[type].many}`).join(', ')
}

export function CustomersView({ onDeleted, onFocusAfterDelete }: { onDeleted: (message: string) => void; onFocusAfterDelete: () => void }) {
  const { db, runCommand } = useAppState()

  if (db.customers.length === 0) return <EmptyRecords title="No customers" />

  function remove(customer: Customer) {
    const result = runCommand((current) => deleteCustomer(current, { customerId: customer.id }))
    onDeleted(result.ok ? `${customer.name} was deleted with their properties, agreements and appointments.` : result.error)
  }

  return (
    <div className="relative mt-6 overflow-x-auto rounded-lg border">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">Customers</caption>
        <thead className="bg-muted text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Name</th>
            <th scope="col" className="px-4 py-2 font-medium">Contact</th>
            <th scope="col" className="px-4 py-2 font-medium">Properties</th>
            <th scope="col" className="px-4 py-2 font-medium">Appointments</th>
            <th scope="col" className="px-4 py-2 font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {db.customers.map((customer) => {
            const properties = db.properties.filter((property) => property.customerId === customer.id)
            const impact = deleteCustomerImpact(db, customer.id)
            const contacts = [customer.phone, customer.email].filter(Boolean)
            return (
              <tr key={customer.id} className="border-t align-top">
                <th scope="row" className="px-4 py-3 font-semibold">
                  <CustomerName>{customer.name}</CustomerName>
                </th>
                <td className="px-4 py-3">
                  {contacts.length > 0
                    ? contacts.map((contact) => <span key={contact} className="block">{contact}</span>)
                    : <span className="text-muted-foreground">No contact details on file</span>}
                </td>
                <td className="px-4 py-3">
                  <ul>
                    {properties.map((property) => (
                      <li key={property.id}>
                        {property.label}, {AREA_LABEL[property.area]}
                        {property.pets.length > 0 && <span className="text-muted-foreground"> · {petsLabel(property)}</span>}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{impact.appointmentCount}</td>
                <td className="px-4 py-3 text-right">
                  <ConfirmDeleteButton
                    name={customer.name}
                    onConfirm={() => remove(customer)}
                    onFocusAfterDelete={onFocusAfterDelete}
                    impact={`This also deletes ${plural(impact.propertyCount, 'property', 'properties')}, ${plural(impact.agreementCount, 'agreement')} and ${plural(impact.appointmentCount, 'appointment')}. Change History keeps its records.`}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
