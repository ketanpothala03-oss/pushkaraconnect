import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, LogOut, ShieldCheck, UserCheck } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import {
  DEMO_STAFF_PROFILES,
  loginWithDemoProfile,
  logoutUser,
  ROLES,
} from '../../services/authService'

export function StaffLoginPage({ requiredRoles = [] }) {
  const { currentUser, refreshAll } = useAppState()
  const [selectedId, setSelectedId] = useState(
    () =>
      DEMO_STAFF_PROFILES.find((p) => requiredRoles.includes(p.role))?.id ||
      DEMO_STAFF_PROFILES[0].id,
  )
  const navigate = useNavigate()

  const handleSignIn = (profileId) => {
    const user = loginWithDemoProfile(profileId)
    refreshAll()
    if (requiredRoles.length === 0) {
      if (user.role === ROLES.COORDINATOR) navigate('/operations')
      else if (user.role === ROLES.SUPERVISOR) navigate('/supervisor')
      else if (user.role === ROLES.WORKER) navigate('/worker')
      else if (user.role === ROLES.VOLUNTEER) navigate('/report')
      else navigate('/')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-3xl border-2 border-teal-300 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-800 shrink-0">
            <KeyRound className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-block rounded-full bg-amber-100 px-3 py-0.5 text-xs font-black uppercase text-amber-900">
              Demonstration Role Authentication
            </div>
            <h1 className="mt-1 text-2xl font-black text-stone-950">
              Staff & Operations Sign-In
            </h1>
            <p className="text-sm font-medium text-stone-700">
              Public pilgrims never need to log in. Coordinators, Supervisors, Field Workers, and Volunteers sign in below using demonstration role accounts (Supabase Auth ready when configured).
            </p>
          </div>
        </div>

        {currentUser && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-950">
              <UserCheck className="h-5 w-5 text-emerald-700" />
              <span>
                Signed in as {currentUser.name} ({currentUser.role})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                logoutUser()
                refreshAll()
              }}
              className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {DEMO_STAFF_PROFILES.map((profile) => {
            const active = selectedId === profile.id
            const recommended = requiredRoles.includes(profile.role)
            return (
              <div
                key={profile.id}
                className={`flex flex-col justify-between rounded-2xl border-2 p-4 text-left transition ${
                  active
                    ? 'border-[#0f5e59] bg-teal-50 ring-2 ring-teal-200'
                    : 'border-stone-200 bg-stone-50 hover:border-stone-400'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(profile.id)}
                  className="text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-stone-900 px-2 py-0.5 text-[11px] font-black text-white">
                      {profile.role}
                    </span>
                    {recommended && (
                      <span className="text-[11px] font-black text-teal-800">
                        Required for this screen
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-base font-black text-stone-950">
                    {profile.name}
                  </div>
                  <div className="text-xs font-semibold text-stone-700">
                    {profile.departmentName}
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">
                    {profile.assignedScope}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleSignIn(profile.id)}
                  className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0f5e59] px-3 py-1.5 text-xs font-black text-white hover:bg-[#0b4743]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Instant Sign In as {profile.role}</span>
                </button>
              </div>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => handleSignIn(selectedId)}
          className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0f5e59] px-6 py-3 text-base font-black text-white shadow-sm hover:bg-[#0b4743]"
        >
          <ShieldCheck className="h-5 w-5" />
          <span>Sign In with Selected Demonstration Profile</span>
        </button>
      </div>
    </div>
  )
}
