import { ShieldAlert, Lock } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { hasRoleAccess, logoutUser } from '../../services/authService'
import { StaffLoginPage } from '../../pages/auth/StaffLoginPage'

export function RoleGuard({ allowedRoles = [], children }) {
  const { currentUser, refreshAll } = useAppState()

  if (!currentUser) {
    return <StaffLoginPage requiredRoles={allowedRoles} />
  }

  if (!hasRoleAccess(currentUser, allowedRoles)) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-3xl border-2 border-red-400 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3 text-red-900">
          <Lock className="h-8 w-8 shrink-0 text-red-700" />
          <div>
            <h1 className="text-2xl font-black">Unauthorized Role Access</h1>
            <p className="mt-1 text-sm font-medium text-stone-700">
              You are signed in as <strong>{currentUser.name}</strong> ({currentUser.role}). This screen is restricted to: <strong>{allowedRoles.join(', ')}</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              logoutUser()
              refreshAll()
            }}
            className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#b45309] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#92400e]"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>Switch Staff Role</span>
          </button>
        </div>
      </div>
    )
  }

  return children
}
