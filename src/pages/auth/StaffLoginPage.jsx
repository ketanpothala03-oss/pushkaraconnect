import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, Lock, LogOut, ShieldAlert, ShieldCheck, UserCheck } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import {
  DEMO_STAFF_PROFILES,
  loginWithAuthorityPasscode,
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
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')
  const navigate = useNavigate()

  const selectedProfile =
    DEMO_STAFF_PROFILES.find((p) => p.id === selectedId) || DEMO_STAFF_PROFILES[0]

  const handleSignIn = async (event) => {
    event.preventDefault()
    setAuthError('')
    if (!passcode.trim()) {
      setAuthError('Enter the authorized officer passcode to unlock controller pages.')
      return
    }
    setSubmitting(true)
    try {
      const user = await loginWithAuthorityPasscode({
        profileId: selectedProfile.id,
        role: selectedProfile.role,
        passcode,
      })
      setPasscode('')
      refreshAll()
      if (requiredRoles.length === 0) {
        if (user.role === ROLES.COORDINATOR) navigate('/operations')
        else if (user.role === ROLES.SUPERVISOR) navigate('/supervisor')
        else if (user.role === ROLES.WORKER) navigate('/worker')
        else if (user.role === ROLES.VOLUNTEER) navigate('/report')
        else navigate('/')
      }
    } catch (err) {
      setAuthError(err?.message || 'Authority verification failed. Check your passcode.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-3xl border-2 border-teal-400 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-800 shrink-0">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-0.5 text-xs font-black uppercase text-red-900">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Restricted Authority Access</span>
            </div>
            <h1 className="mt-1 text-2xl font-black text-stone-950">
              Authority Staff & Operations Login
            </h1>
            <p className="text-sm font-medium text-stone-700">
              Public pilgrims never need to sign in to scan QRs or report issues. Coordinator Desk, Zone Supervisor, Field Worker, and Location QR Manager pages require server-verified Authority credentials.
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

        <form onSubmit={handleSignIn} className="space-y-5">
          <div>
            <div className="mb-2 text-xs font-black uppercase tracking-wider text-stone-600">
              1. Select Authorized Authority Role
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {DEMO_STAFF_PROFILES.map((profile) => {
                const active = selectedId === profile.id
                const recommended = requiredRoles.includes(profile.role)
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(profile.id)
                      setAuthError('')
                    }}
                    className={`flex flex-col justify-between rounded-2xl border-2 p-4 text-left transition ${
                      active
                        ? 'border-[#0f5e59] bg-teal-50 ring-2 ring-teal-200'
                        : 'border-stone-200 bg-stone-50 hover:border-stone-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="rounded-lg bg-stone-900 px-2 py-0.5 text-[11px] font-black text-white">
                        {profile.role}
                      </span>
                      {recommended && (
                        <span className="text-[11px] font-black text-teal-800">
                          Required Role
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
                )
              })}
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border-2 border-stone-200 bg-[#fdfaf4] p-4">
            <label htmlFor="authority-passcode-input" className="block text-sm font-extrabold text-stone-900">
              2. Authority Passcode / PIN ({selectedProfile.role})
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
                <input
                  id="authority-passcode-input"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value)
                    setAuthError('')
                  }}
                  placeholder={`Enter ${selectedProfile.role} Authority Passcode...`}
                  className="min-h-[48px] w-full rounded-xl border-2 border-stone-300 bg-white pl-10 pr-12 text-base font-bold text-stone-950 focus:border-[#0f5e59]"
                />
                <button
                  type="button"
                  aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  onClick={() => setShowPasscode((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-600 hover:bg-stone-100"
                >
                  {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <p className="text-xs font-medium text-stone-600">
              Verified server-side via encrypted HMAC session token. Unauthorized access to Operations, Supervisor, Worker, or QR Manager routes is blocked.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-2xl border-2 border-red-300 bg-red-50 p-3.5 text-sm font-bold text-red-950"
            >
              <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0f5e59] px-6 py-3 text-base font-black text-white shadow-sm hover:bg-[#0b4743] disabled:opacity-60"
          >
            <ShieldCheck className="h-5 w-5" />
            <span>
              {submitting ? 'Verifying Authority...' : `Verify & Sign In as ${selectedProfile.role}`}
            </span>
          </button>
        </form>
      </div>
    </div>
  )
}
