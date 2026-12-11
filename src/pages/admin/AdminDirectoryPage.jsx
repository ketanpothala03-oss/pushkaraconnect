import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import QRCode from 'qrcode'
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Power,
  QrCode,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import {
  deleteCustomQrLocation,
  listAllRegisteredQrLocations,
  listDistricts,
  listGhatsRange,
  resolveQrTarget,
  setQrLocationActive,
  syncQrRegistryFromServer,
} from '../../services/facilityService'
import { buildRegisteredPointQrUrl, validateQrTargetUrl } from '../../utils/qrParser'
import { useAppState } from '../../hooks/useAppState'
import { LocationQrGenerator } from '../../components/reporting/LocationQrGenerator'

const REGISTRY_PAGE_SIZE = 6
const GHAT_PAGE_SIZE = 6

export function AdminDirectoryPage() {
  const { setActiveQr, currentUser, setActiveSubContext } = useAppState()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState('generate') // 'generate' | 'registry'
  const [registryRevision, setRegistryRevision] = useState(0)

  useEffect(() => {
    setActiveSubContext(`admin:${activeTab}`)
    void syncQrRegistryFromServer().then(() => setRegistryRevision((v) => v + 1))
    return () => setActiveSubContext('')
  }, [activeTab, setActiveSubContext])

  // Tab 2: Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('')
  const [districtFilter, setDistrictFilter] = useState('')
  const [ghatFilter, setGhatFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL') // 'ALL' | 'ACTIVE' | 'INACTIVE'
  const [registryPage, setRegistryPage] = useState(1)
  const [ghatPage, setGhatPage] = useState(1)

  // Inspected QR Details Modal / Card + Confirm Delete
  const [inspectedRecord, setInspectedRecord] = useState(null)
  const [inspectedQrImg, setInspectedQrImg] = useState('')
  const [inspectedUrl, setInspectedUrl] = useState('')
  const [inspectLoading, setInspectLoading] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState('')
  const [selectedGhatCode, setSelectedGhatCode] = useState('GH-001')
  const [statusBanner, setStatusBanner] = useState('')
  const [errorBanner, setErrorBanner] = useState('')
  const [copiedKey, setCopiedKey] = useState('')

  const districts = listDistricts()

  const allRegisteredQrs = useMemo(() => {
    void registryRevision
    return listAllRegisteredQrLocations()
  }, [registryRevision])

  const registeredGhatOptions = useMemo(() => {
    const map = new Map()
    allRegisteredQrs.forEach((item) => {
      if (!map.has(item.ghatCode)) {
        map.set(item.ghatCode, `${item.ghatCode} • ${item.ghatName}`)
      }
    })
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [allRegisteredQrs])

  const filteredRegisteredQrs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allRegisteredQrs.filter((item) => {
      if (districtFilter && item.districtId !== districtFilter) return false
      if (ghatFilter && item.ghatCode !== ghatFilter) return false
      if (statusFilter === 'ACTIVE' && !item.active) return false
      if (statusFilter === 'INACTIVE' && item.active) return false
      if (!q) return true
      return (
        String(item.qrIdentifier || '').toLowerCase().includes(q) ||
        String(item.ghatCode || '').toLowerCase().includes(q) ||
        String(item.ghatName || '').toLowerCase().includes(q) ||
        String(item.districtName || '').toLowerCase().includes(q) ||
        String(item.zoneCode || '').toLowerCase().includes(q) ||
        String(item.zoneName || '').toLowerCase().includes(q) ||
        String(item.reportingPointName || '').toLowerCase().includes(q)
      )
    })
  }, [allRegisteredQrs, districtFilter, ghatFilter, statusFilter, searchQuery])

  const totalRegistryPages = Math.max(
    1,
    Math.ceil(filteredRegisteredQrs.length / REGISTRY_PAGE_SIZE),
  )
  const safeRegistryPage = Math.min(registryPage, totalRegistryPages)
  const pagedRegisteredQrs = filteredRegisteredQrs.slice(
    (safeRegistryPage - 1) * REGISTRY_PAGE_SIZE,
    safeRegistryPage * REGISTRY_PAGE_SIZE,
  )

  const matchingGhats = useMemo(
    () => listGhatsRange(1, 30, ghatFilter || searchQuery, districtFilter),
    [ghatFilter, searchQuery, districtFilter],
  )
  const totalGhatPages = Math.max(1, Math.ceil(matchingGhats.length / GHAT_PAGE_SIZE))
  const safeGhatPage = Math.min(ghatPage, totalGhatPages)
  const pagedGhats = matchingGhats.slice(
    (safeGhatPage - 1) * GHAT_PAGE_SIZE,
    safeGhatPage * GHAT_PAGE_SIZE,
  )

  const inspectedGhatDetails = resolveQrTarget(selectedGhatCode)

  const openAsQrScan = (qrIdentifier) => {
    setActiveQr(qrIdentifier)
    navigate(`/ghat/${encodeURIComponent(qrIdentifier)}`)
  }

  const handleInspectQr = async (record) => {
    setErrorBanner('')
    setInspectLoading(true)
    try {
      const targetUrl = buildRegisteredPointQrUrl(record.qrIdentifier, '', {
        ghatCode: record.ghatCode,
        ghatName: record.ghatName,
        location: record.reportingPointName,
      })
      const check = validateQrTargetUrl(targetUrl)
      if (!check.valid) {
        setErrorBanner('Could not build a valid target URL for this QR record.')
        return
      }
      const imgUrl = await QRCode.toDataURL(check.url, {
        width: 300,
        margin: 2,
        color: { dark: '#0b3f3c', light: '#ffffff' },
      })
      setInspectedRecord(record)
      setInspectedUrl(check.url)
      setInspectedQrImg(imgUrl)
    } catch {
      setErrorBanner('Could not render QR preview image.')
    } finally {
      setInspectLoading(false)
    }
  }

  const handleDownloadQrPng = async (record) => {
    setErrorBanner('')
    try {
      const targetUrl = buildRegisteredPointQrUrl(record.qrIdentifier, '', {
        ghatCode: record.ghatCode,
        ghatName: record.ghatName,
        location: record.reportingPointName,
      })
      const check = validateQrTargetUrl(targetUrl)
      if (!check.valid) {
        setErrorBanner('Invalid target URL blocked before download.')
        return
      }
      const dataUrl = await QRCode.toDataURL(check.url, {
        width: 340,
        margin: 2,
        color: { dark: '#0b3f3c', light: '#ffffff' },
      })
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `${record.qrIdentifier}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setStatusBanner(`Downloaded QR image for ${record.qrIdentifier}.`)
    } catch {
      setErrorBanner('Download failed. Please try Inspect QR Details instead.')
    }
  }

  const handleToggleActive = (record) => {
    const updated = setQrLocationActive(record.qrIdentifier, !record.active)
    setRegistryRevision((v) => v + 1)
    if (inspectedRecord?.qrIdentifier === record.qrIdentifier && updated) {
      setInspectedRecord(updated)
    }
    setStatusBanner(
      `${record.qrIdentifier} marked as ${!record.active ? 'Active' : 'Inactive'}.`,
    )
  }

  const handleConfirmDelete = (qrIdentifier) => {
    const deleted = deleteCustomQrLocation(qrIdentifier)
    setConfirmDeleteId('')
    if (deleted) {
      if (inspectedRecord?.qrIdentifier === qrIdentifier) {
        setInspectedRecord(null)
      }
      setRegistryRevision((v) => v + 1)
      setStatusBanner(`Deleted custom QR ${qrIdentifier}.`)
    } else {
      setErrorBanner('Demo seed QR entries cannot be deleted; you can set them Inactive instead.')
    }
  }

  const handleCopyUrl = async (url, key) => {
    if (!url || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(url)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(''), 2000)
    } catch {
      setErrorBanner('Clipboard copy not available.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Unified Header Banner */}
      <div className="rounded-3xl border-2 border-amber-300 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/images/buttons/qr-scan.svg"
              alt=""
              className="h-14 w-14 rounded-2xl border border-stone-200"
            />
            <div>
              <div className="inline-block rounded-full bg-teal-100 px-3 py-0.5 text-[11px] font-black uppercase text-teal-950">
                Authority QR Controller • {currentUser?.role || 'STAFF'}
              </div>
              <h1 className="mt-1 text-2xl sm:text-3xl font-black text-[#0b3f3c]">
                Location QR Manager
              </h1>
              <p className="text-sm font-medium text-stone-700">
                Generate location-specific QR codes and inspect, filter, download, or test the unified ghat QR registry.
              </p>
            </div>
          </div>
        </div>

        {/* Clear Active-Tab Bar */}
        <div
          role="tablist"
          aria-label="Location QR Manager Tabs"
          className="flex flex-wrap gap-2 border-t border-stone-200 pt-3"
        >
          <button
            type="button"
            role="tab"
            id="tab-generate-qr"
            aria-selected={activeTab === 'generate'}
            aria-controls="panel-generate-qr"
            onClick={() => setActiveTab('generate')}
            className={`flex min-h-[46px] items-center gap-2 rounded-2xl border-2 px-5 py-2 text-sm font-black transition ${
              activeTab === 'generate'
                ? 'border-[#0f5e59] bg-[#0f5e59] text-white shadow-sm ring-2 ring-teal-200'
                : 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-teal-50'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Generate QR</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-qr-registry"
            aria-selected={activeTab === 'registry'}
            aria-controls="panel-qr-registry"
            onClick={() => setActiveTab('registry')}
            className={`flex min-h-[46px] items-center gap-2 rounded-2xl border-2 px-5 py-2 text-sm font-black transition ${
              activeTab === 'registry'
                ? 'border-[#b45309] bg-[#b45309] text-white shadow-sm ring-2 ring-amber-200'
                : 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-amber-50'
            }`}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            <span>QR Registry</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-black ${
                activeTab === 'registry'
                  ? 'bg-white text-[#92400e]'
                  : 'bg-stone-200 text-stone-800'
              }`}
            >
              {allRegisteredQrs.length}
            </span>
          </button>
        </div>
      </div>

      {/* Tab 1: Generate QR */}
      {activeTab === 'generate' && (
        <div
          id="panel-generate-qr"
          role="tabpanel"
          aria-labelledby="tab-generate-qr"
          className="space-y-4"
        >
          <LocationQrGenerator
            onGenerated={() => setRegistryRevision((v) => v + 1)}
            onOpenProblemPortal={(info) => openAsQrScan(info.qrIdentifier || info.ghatCode || 'GH-001')}
          />
        </div>
      )}

      {/* Tab 2: QR Registry */}
      {activeTab === 'registry' && (
        <div
          id="panel-qr-registry"
          role="tabpanel"
          aria-labelledby="tab-qr-registry"
          className="space-y-6"
        >
          {statusBanner && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                {statusBanner}
              </span>
              <button
                type="button"
                onClick={() => setStatusBanner('')}
                aria-label="Dismiss message"
                className="text-emerald-900 hover:text-emerald-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-900"
            >
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner('')}
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Search & Filters */}
          <div className="rounded-3xl border-2 border-stone-200 bg-white p-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-stone-400" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setRegistryPage(1)
                    setGhatPage(1)
                  }}
                  placeholder="Search QR ID, ghat, district, zone or facility..."
                  aria-label="Search QR registry"
                  className="min-h-[48px] w-full rounded-2xl border-2 border-stone-300 pl-10 pr-4 text-sm font-bold"
                />
              </div>

              <select
                value={districtFilter}
                onChange={(e) => {
                  setDistrictFilter(e.target.value)
                  setRegistryPage(1)
                  setGhatPage(1)
                }}
                aria-label="Filter by District"
                className="min-h-[48px] rounded-2xl border-2 border-stone-300 bg-white px-3 text-sm font-bold md:col-span-3"
              >
                <option value="">All Districts</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                value={ghatFilter}
                onChange={(e) => {
                  setGhatFilter(e.target.value)
                  setRegistryPage(1)
                  setGhatPage(1)
                }}
                aria-label="Filter by Ghat"
                className="min-h-[48px] rounded-2xl border-2 border-stone-300 bg-white px-3 text-sm font-bold md:col-span-2"
              >
                <option value="">All Ghats</option>
                {registeredGhatOptions.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setRegistryPage(1)
                }}
                aria-label="Filter by Status"
                className="min-h-[48px] rounded-2xl border-2 border-stone-300 bg-white px-3 text-sm font-bold md:col-span-2"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Inactive Only</option>
              </select>
            </div>
          </div>

          {/* Inspected QR Details Panel */}
          {(inspectLoading || inspectedRecord) && (
            <div className="rounded-3xl border-2 border-[#0f5e59] bg-teal-50/70 p-5 space-y-4">
              {inspectLoading ? (
                <div className="py-6 text-center text-sm font-bold text-teal-900">
                  Loading QR inspection details...
                </div>
              ) : (
                inspectedRecord && (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-center">
                    <div className="flex justify-center md:col-span-4">
                      <img
                        src={inspectedQrImg}
                        alt={`QR code ${inspectedRecord.qrIdentifier}`}
                        className="h-48 w-48 rounded-2xl border-2 border-teal-300 bg-white p-2 shadow-sm"
                      />
                    </div>
                    <div className="space-y-3 md:col-span-8">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-black uppercase text-teal-800">
                            Inspected QR Record
                          </div>
                          <h3 className="text-lg font-black text-stone-950">
                            {inspectedRecord.qrIdentifier}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectedRecord(null)}
                          className="rounded-xl border border-stone-300 bg-white px-3 py-1 text-xs font-extrabold text-stone-700 hover:bg-stone-100"
                        >
                          Close Details
                        </button>
                      </div>

                      <div className="rounded-2xl border border-teal-200 bg-white p-3 text-xs font-semibold text-stone-800 space-y-1">
                        <div><strong>District:</strong> {inspectedRecord.districtName}</div>
                        <div><strong>Ghat:</strong> {inspectedRecord.ghatCode} — {inspectedRecord.ghatName}</div>
                        <div><strong>Zone:</strong> {inspectedRecord.zoneCode} — {inspectedRecord.zoneName}</div>
                        <div><strong>Facility / Point:</strong> {inspectedRecord.reportingPointName}</div>
                        <div><strong>Status:</strong> {inspectedRecord.active ? 'Active' : 'Inactive'}</div>
                        <div className="truncate text-stone-500"><strong>Target URL:</strong> {inspectedUrl}</div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <a
                          href={inspectedQrImg}
                          download={`${inspectedRecord.qrIdentifier}.png`}
                          className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0f5e59] px-4 py-2 text-xs font-extrabold text-white"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                          <span>Download QR PNG</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(inspectedUrl, 'inspect')}
                          className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-extrabold text-stone-900"
                        >
                          {copiedKey === 'inspect' ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                          <span>{copiedKey === 'inspect' ? 'Copied' : 'Copy Target URL'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openAsQrScan(inspectedRecord.qrIdentifier)}
                          className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#b45309] px-4 py-2 text-xs font-extrabold text-white"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          <span>Open Reporting Form</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {/* Registered QR Records List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-black text-stone-950">
                Registered Location QRs ({filteredRegisteredQrs.length})
              </h2>
              {filteredRegisteredQrs.length > REGISTRY_PAGE_SIZE && (
                <div className="flex items-center gap-2 text-xs font-bold text-stone-700">
                  <button
                    type="button"
                    disabled={safeRegistryPage <= 1}
                    onClick={() => setRegistryPage((p) => Math.max(1, p - 1))}
                    className="flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </button>
                  <span>
                    Page {safeRegistryPage} of {totalRegistryPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeRegistryPage >= totalRegistryPages}
                    onClick={() => setRegistryPage((p) => Math.min(totalRegistryPages, p + 1))}
                    className="flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 disabled:opacity-40"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {pagedRegisteredQrs.length === 0 ? (
              <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center space-y-3">
                <div className="text-base font-extrabold text-stone-700">
                  No registered QR records match your current search or filters.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('')
                    setDistrictFilter('')
                    setGhatFilter('')
                    setStatusFilter('ALL')
                    setRegistryPage(1)
                  }}
                  className="rounded-xl bg-[#0f5e59] px-4 py-2 text-xs font-extrabold text-white"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {pagedRegisteredQrs.map((item) => (
                  <div
                    key={item.qrIdentifier}
                    className={`rounded-2xl border-2 bg-white p-4 space-y-3 ${
                      item.active ? 'border-stone-200' : 'border-stone-300 bg-stone-50 opacity-85'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-lg bg-teal-100 px-2.5 py-1 text-xs font-black text-teal-950">
                        {item.qrIdentifier}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                            item.active
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-stone-200 text-stone-700'
                          }`}
                        >
                          {item.active ? 'Active' : 'Inactive'}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-900">
                          {item.isCustom ? 'Operator QR' : 'Demo Registry'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="text-base font-black text-stone-950">
                        {item.reportingPointName}
                      </div>
                      <div className="text-xs font-semibold text-stone-600">
                        {item.districtName} • {item.ghatCode} ({item.ghatName}) • {item.zoneCode} ({item.zoneName})
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleInspectQr(item)}
                        className="flex items-center gap-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-900 hover:bg-stone-100"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Inspect</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadQrPng(item)}
                        className="flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-900 hover:bg-stone-100"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>PNG</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openAsQrScan(item.qrIdentifier)}
                        className="flex items-center gap-1 rounded-xl bg-[#b45309] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#92400e]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Open Form</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        className="flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                      >
                        <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{item.active ? 'Deactivate' : 'Activate'}</span>
                      </button>

                      {item.isCustom && (
                        confirmDeleteId === item.qrIdentifier ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(item.qrIdentifier)}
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
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.qrIdentifier)}
                            className="flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-900 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Standard Ghat Facility QR Directory (GH-001 to GH-500, paginated) */}
          <div className="rounded-3xl border-2 border-teal-200 bg-teal-50/50 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold uppercase text-teal-800">
                  Standard Ghat & Facility Directory ({inspectedGhatDetails.ghat.ghatCode})
                </div>
                <h3 className="text-lg font-black text-stone-950">
                  {inspectedGhatDetails.ghat.name} — {inspectedGhatDetails.ghat.districtName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openAsQrScan(inspectedGhatDetails.ghat.ghatCode)}
                className="flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0f5e59] px-4 py-2 text-xs font-extrabold text-white"
              >
                <QrCode className="h-4 w-4" />
                <span>Open {inspectedGhatDetails.ghat.ghatCode} Form</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {inspectedGhatDetails.facilities.map((fac) => (
                <button
                  key={fac.id}
                  type="button"
                  onClick={() => openAsQrScan(fac.publicQrIdentifier)}
                  className="rounded-2xl border border-teal-200 bg-white p-3 text-left transition hover:border-teal-600"
                >
                  <div className="flex items-center justify-between text-xs font-extrabold text-teal-800">
                    <span>{fac.publicQrIdentifier}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </div>
                  <div className="mt-1 text-sm font-bold text-stone-900">
                    {fac.facilityName}
                  </div>
                  <div className="text-xs text-stone-600">{fac.referencePoint}</div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-teal-200 pt-3">
              <div className="text-xs font-extrabold uppercase text-stone-600">
                Browse Ghats (Showing {pagedGhats.length} of {matchingGhats.length})
              </div>
              {matchingGhats.length > GHAT_PAGE_SIZE && (
                <div className="flex items-center gap-2 text-xs font-bold text-stone-700">
                  <button
                    type="button"
                    disabled={safeGhatPage <= 1}
                    onClick={() => setGhatPage((p) => Math.max(1, p - 1))}
                    className="flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </button>
                  <span>
                    Page {safeGhatPage} of {totalGhatPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeGhatPage >= totalGhatPages}
                    onClick={() => setGhatPage((p) => Math.min(totalGhatPages, p + 1))}
                    className="flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1 disabled:opacity-40"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pagedGhats.map((ghat) => (
                <div
                  key={ghat.ghatCode}
                  className={`rounded-2xl border-2 bg-white p-4 transition ${
                    selectedGhatCode === ghat.ghatCode
                      ? 'border-orange-600 ring-2 ring-orange-200'
                      : 'border-stone-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-orange-100 px-2.5 py-1 text-xs font-black text-orange-900">
                      {ghat.ghatCode}
                    </span>
                    <span className="text-xs font-bold text-stone-600">{ghat.districtName}</span>
                  </div>
                  <div className="mt-2 text-base font-black text-stone-950">{ghat.name}</div>
                  <div className="text-xs text-stone-600">{ghat.address}</div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedGhatCode(ghat.ghatCode)}
                      className="flex-1 rounded-xl border border-stone-300 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                    >
                      Inspect QRs
                    </button>
                    <button
                      type="button"
                      onClick={() => openAsQrScan(ghat.ghatCode)}
                      className="flex-1 rounded-xl bg-orange-700 py-2 text-xs font-extrabold text-white hover:bg-orange-800"
                    >
                      Open Form
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
