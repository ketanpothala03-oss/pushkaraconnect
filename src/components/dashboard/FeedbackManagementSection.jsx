import { useMemo, useState } from 'react'
import { CheckCircle2, MessageSquareHeart, Sparkles, Star, Trash2 } from 'lucide-react'
import { AI_MODEL_ID, summarizeFeedbackWithAi } from '../../services/aiAssistService'
import {
  deleteFeedbackEntry,
  FEEDBACK_STATUSES,
  FEEDBACK_TYPES,
  updateFeedbackEntry,
} from '../../services/feedbackService'

const STATUS_BADGE = {
  NEW: 'bg-amber-100 text-amber-950 border-amber-300',
  REVIEWED: 'bg-blue-100 text-blue-950 border-blue-300',
  RESOLVED: 'bg-emerald-100 text-emerald-950 border-emerald-300',
  ARCHIVED: 'bg-stone-200 text-stone-700 border-stone-300',
}

export function FeedbackManagementSection({
  feedbackEntries = [],
  actorName = 'District Coordinator',
  onUpdated,
}) {
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchText, setSearchText] = useState('')
  const [draftNotes, setDraftNotes] = useState({})
  const [confirmDeleteId, setConfirmDeleteId] = useState('')
  const [aiDigest, setAiDigest] = useState(null)
  const [digestLoading, setDigestLoading] = useState(false)

  const filteredFeedback = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return feedbackEntries.filter((item) => {
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false
      if (!q) return true
      return (
        String(item.feedbackCode || '').toLowerCase().includes(q) ||
        String(item.subject || '').toLowerCase().includes(q) ||
        String(item.message || '').toLowerCase().includes(q) ||
        String(item.locationHint || '').toLowerCase().includes(q) ||
        String(item.submittedByName || '').toLowerCase().includes(q)
      )
    })
  }, [feedbackEntries, typeFilter, statusFilter, searchText])

  const counts = {
    total: feedbackEntries.length,
    newCount: feedbackEntries.filter((f) => f.status === 'NEW').length,
    reviewed: feedbackEntries.filter((f) => f.status === 'REVIEWED').length,
    resolved: feedbackEntries.filter((f) => f.status === 'RESOLVED').length,
  }

  const handleStatusUpdate = (item, nextStatus) => {
    updateFeedbackEntry(item.id, {
      status: nextStatus,
      adminNotes: draftNotes[item.id] ?? item.adminNotes,
      actorName,
    })
    onUpdated?.()
  }

  const handleDelete = (id) => {
    deleteFeedbackEntry(id)
    setConfirmDeleteId('')
    onUpdated?.()
  }

  return (
    <section
      aria-labelledby="admin-feedback-heading"
      className="space-y-4 rounded-3xl border-2 border-teal-200 bg-white p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0f5e59] text-white">
            <MessageSquareHeart className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="admin-feedback-heading"
              className="text-xl font-black text-[#0b3f3c]"
            >
              Visitor & User Feedback Management
            </h2>
            <p className="text-sm font-medium text-stone-700">
              Review submitted suggestions, experience ratings, and service complaints separately from field incident tickets.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-black">
          <span className="rounded-xl bg-stone-100 px-3 py-1.5 text-stone-900">
            Total: {counts.total}
          </span>
          <span className="rounded-xl bg-amber-100 px-3 py-1.5 text-amber-950">
            New: {counts.newCount}
          </span>
          <span className="rounded-xl bg-blue-100 px-3 py-1.5 text-blue-950">
            Reviewed: {counts.reviewed}
          </span>
          <span className="rounded-xl bg-emerald-100 px-3 py-1.5 text-emerald-950">
            Resolved: {counts.resolved}
          </span>
          <button
            type="button"
            disabled={digestLoading || feedbackEntries.length === 0}
            onClick={async () => {
              setDigestLoading(true)
              const res = await summarizeFeedbackWithAi({ entries: feedbackEntries, language: 'en' })
              setAiDigest(res)
              setDigestLoading(false)
            }}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-[#b45309] bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#b45309]" aria-hidden="true" />
            <span>{digestLoading ? 'Analyzing...' : 'AI Feedback Insights'}</span>
          </button>
        </div>
      </div>

      {aiDigest?.reply && (
        <div className="rounded-2xl border-2 border-teal-300 bg-teal-50/70 p-4 space-y-1">
          <div className="text-xs font-black uppercase text-[#0b3f3c]">
            Feedback Summary • {AI_MODEL_ID} ({aiDigest.fallback ? 'Demo' : 'OpenRouter Live'})
          </div>
          <p className="whitespace-pre-line text-sm font-semibold text-stone-900">
            {aiDigest.reply}
          </p>
        </div>
      )}

      {/* Filters */}
      <div className="space-y-2.5 rounded-2xl border border-stone-200 bg-[#fdfaf4] p-3.5">
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search feedback by code, message, location, or submitter..."
          aria-label="Search submitted feedback"
          className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold"
        />

        <div className="flex flex-wrap gap-2">
          {['ALL', ...FEEDBACK_TYPES.map((t) => t.code)].map((tCode) => (
            <button
              key={tCode}
              type="button"
              onClick={() => setTypeFilter(tCode)}
              className={`rounded-xl border px-3 py-1 text-xs font-extrabold ${
                typeFilter === tCode
                  ? 'border-[#0f5e59] bg-[#0f5e59] text-white'
                  : 'border-stone-300 bg-white text-stone-800'
              }`}
            >
              {tCode === 'ALL'
                ? 'All Types'
                : FEEDBACK_TYPES.find((t) => t.code === tCode)?.label || tCode}
            </button>
          ))}

          {['ALL', ...FEEDBACK_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl border px-3 py-1 text-xs font-bold ${
                statusFilter === st
                  ? 'border-[#b45309] bg-[#b45309] text-white'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              {st === 'ALL' ? 'All Statuses' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Feedback List */}
      {filteredFeedback.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-stone-300 p-6 text-center text-sm font-bold text-stone-600">
          No feedback entries match your current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFeedback.map((item) => {
            const noteVal = draftNotes[item.id] ?? item.adminNotes ?? ''
            return (
              <div
                key={item.id}
                className="rounded-2xl border-2 border-stone-200 bg-[#fdfaf4] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-stone-900 px-2 py-0.5 text-xs font-black text-white">
                        {item.feedbackCode}
                      </span>
                      <span className="rounded-lg border border-teal-300 bg-teal-50 px-2 py-0.5 text-xs font-extrabold text-teal-950">
                        {FEEDBACK_TYPES.find((t) => t.code === item.type)?.label || item.type}
                      </span>
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-xs font-black ${
                          STATUS_BADGE[item.status] || STATUS_BADGE.NEW
                        }`}
                      >
                        {item.status}
                      </span>
                      <span className="flex items-center gap-0.5 text-xs font-black text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                        {item.rating}/5
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-black text-stone-950">
                      {item.subject}
                    </h3>
                    <div className="text-xs font-semibold text-stone-600">
                      From: {item.submittedByName}
                      {item.locationHint ? ` • Location: ${item.locationHint}` : ''} •{' '}
                      {new Date(item.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>

                <p className="rounded-xl border border-stone-200 bg-white p-3 text-sm font-medium text-stone-900">
                  {item.message}
                </p>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) =>
                      setDraftNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Add administrator note..."
                    aria-label={`Admin note for ${item.feedbackCode}`}
                    className="min-h-[40px] flex-1 rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(item, 'REVIEWED')}
                      className="rounded-xl border border-blue-400 bg-blue-50 px-3 py-1.5 text-xs font-extrabold text-blue-950 hover:bg-blue-100"
                    >
                      Mark Reviewed
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(item, 'RESOLVED')}
                      className="flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Resolve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(item, 'ARCHIVED')}
                      className="rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                    >
                      Archive
                    </button>

                    {confirmDeleteId === item.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-xl bg-red-700 px-2.5 py-1.5 text-xs font-black text-white"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId('')}
                          className="rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-900 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
