export function EmptyRecords({ title }: { title: string }) {
  return (
    <div className="mt-8 rounded-lg border border-dashed px-6 py-12 text-center">
      <h2 className="font-heading text-xl font-bold">{title}</h2>
      <p className="mt-2 text-muted-foreground">
        Everything here was deleted. Use <strong className="text-foreground">Restore demo data</strong> in the Demo
        scenarios bar to bring back the fictional seed.
      </p>
    </div>
  )
}
