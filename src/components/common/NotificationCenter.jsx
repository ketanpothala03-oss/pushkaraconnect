import { useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService'

export function NotificationCenter({ targetRole = 'COORDINATOR', onSelectIncidentCode }) {
  const { notifications, refreshAll } = useAppState()
  const [open, setOpen] = useState(false)

  const roleNotifications = notifications.filter(
    (n) => !targetRole || n.targetRole === 'ALL' || n.targetRole === targetRole,
  )
  const unreadCount = roleNotifications.filter((n) => !n.read).length

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-4 py-2 text-sm font-extrabold text-stone-900 hover:bg-stone-100"
      >
        <Bell className="h-4 w-4 text-orange-700" />
        <span>Notifications</span>
        {unreadCount > 0 && (
          <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-black text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-3xl border-2 border-stone-300 bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
            <div className="text-sm font-black text-stone-950">
              Operations Notifications ({roleNotifications.length})
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  markAllNotificationsRead(targetRole)
                  refreshAll()
                }}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-teal-800 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="mt-2.5 max-h-72 space-y-2 overflow-y-auto">
            {roleNotifications.length === 0 ? (
              <div className="py-6 text-center text-xs font-semibold text-stone-500">
                No notifications yet.
              </div>
            ) : (
              roleNotifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(item.id)
                    refreshAll()
                    if (item.incidentCode && onSelectIncidentCode) {
                      onSelectIncidentCode(item.incidentCode)
                    }
                    setOpen(false)
                  }}
                  className={`w-full rounded-2xl border p-3 text-left transition ${
                    item.read
                      ? 'border-stone-200 bg-stone-50 text-stone-700'
                      : 'border-amber-300 bg-amber-50 text-stone-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-black">
                    <span>{item.title}</span>
                    <span className="text-[10px] text-stone-500">
                      {new Date(item.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-medium">{item.message}</div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
