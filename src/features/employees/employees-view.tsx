import { useAppState } from '@/app/use-app-state'
import { ConfirmDeleteButton } from '@/components/shared/confirm-delete-button'
import { EmptyRecords } from '@/components/shared/empty-records'
import { deleteEmployee, deleteEmployeeImpact } from '@/domain/commands/delete'
import { AREA_LABEL, employeeName, PET_LABEL, SERVICE_TYPE_LABEL, type Employee } from '@/domain/model'
import { plural } from '@/lib/utils'

export function EmployeesView({ onDeleted, onFocusAfterDelete }: { onDeleted: (message: string) => void; onFocusAfterDelete: () => void }) {
  const { db, runCommand } = useAppState()

  if (db.employees.length === 0) return <EmptyRecords title="No employees" />

  function remove(employee: Employee) {
    const { appointmentCount } = deleteEmployeeImpact(db, employee.id)
    const result = runCommand((current) => deleteEmployee(current, { employeeId: employee.id }))
    if (!result.ok) return onDeleted(result.error)
    onDeleted(
      appointmentCount === 0
        ? `${employeeName(employee)} was deleted.`
        : `${employeeName(employee)} was deleted. ${plural(appointmentCount, 'appointment')} now need${appointmentCount === 1 ? 's' : ''} attention.`,
    )
  }

  return (
    <div className="relative mt-6 overflow-x-auto rounded-lg border">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">Employees</caption>
        <thead className="bg-muted text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Name</th>
            <th scope="col" className="px-4 py-2 font-medium">Areas</th>
            <th scope="col" className="px-4 py-2 font-medium">Skills</th>
            <th scope="col" className="px-4 py-2 font-medium">Pet allergies</th>
            <th scope="col" className="px-4 py-2 font-medium">Contract</th>
            <th scope="col" className="px-4 py-2 font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {db.employees.map((employee) => {
            const name = employeeName(employee)
            const { appointmentCount } = deleteEmployeeImpact(db, employee.id)
            return (
              <tr key={employee.id} className="border-t align-top">
                <th scope="row" className="px-4 py-3 font-semibold">
                  {name}
                  <span className="block font-normal text-muted-foreground">{employee.email}</span>
                </th>
                <td className="px-4 py-3">
                  Home {AREA_LABEL[employee.homeArea]}
                  <span className="block text-muted-foreground">
                    Works in {employee.serviceAreas.map((area) => AREA_LABEL[area]).join(', ')}
                  </span>
                </td>
                <td className="px-4 py-3">{employee.skills.map((skill) => SERVICE_TYPE_LABEL[skill]).join(', ')}</td>
                <td className="px-4 py-3">
                  {employee.petAllergies.length > 0
                    ? employee.petAllergies.map((pet) => PET_LABEL[pet].many).join(', ')
                    : <span className="text-muted-foreground">None</span>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{employee.contract.weeklyHours} h / week</td>
                <td className="px-4 py-3 text-right">
                  <ConfirmDeleteButton
                    name={name}
                    onConfirm={() => remove(employee)}
                    onFocusAfterDelete={onFocusAfterDelete}
                    impact={
                      appointmentCount === 0
                        ? `${name} has no scheduled appointments. Change History keeps its records.`
                        : `${plural(appointmentCount, 'scheduled appointment')} will lose ${name} and show in Needs attention. Change History keeps its records.`
                    }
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
