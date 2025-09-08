import RoleGuard from '@/app/components/RoleGuard'

export default function MonteurLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <RoleGuard allowedRoles={['monteur']}>
      <div className="min-h-screen bg-gray-50">
        {children}
      </div>
    </RoleGuard>
  )
}