import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QrCode, Search, ExternalLink } from 'lucide-react'
import { listDistricts, listGhatsRange, resolveQrTarget } from '../../services/facilityService'
import { useAppState } from '../../hooks/useAppState'

export function AdminDirectoryPage() {
  const { setActiveQr } = useAppState()
  const [search, setSearch] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [selectedGhatCode, setSelectedGhatCode] = useState('GH-024')
  const navigate = useNavigate()

  const districts = listDistricts()
  const ghats = listGhatsRange(1, 36, search, districtId)
  const inspected = resolveQrTarget(selectedGhatCode)

  const openAsQrScan = (qrIdentifier) => {
    setActiveQr(qrIdentifier)
    navigate(`/ghat/${encodeURIComponent(qrIdentifier)}`)
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border-2 border-stone-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <img
            src="/images/buttons/qr-scan.svg"
            alt=""
            className="h-14 w-14 rounded-2xl border border-stone-200"
          />
          <div>
            <h1 className="text-2xl font-black text-stone-950">
              500 Ghat & Facility QR Registry
            </h1>
            <p className="text-sm font-medium text-stone-700">
              Search GH-001 to GH-500 or simulate scanning a ghat/facility QR code.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search GH-001, GH-024, Kotilingala, Rajahmundry..."
              className="min-h-[48px] w-full rounded-2xl border-2 border-stone-300 pl-10 pr-4 text-sm font-bold"
            />
          </div>

          <select
            value={districtId}
            onChange={(e) => setDistrictId(e.target.value)}
            className="min-h-[48px] rounded-2xl border-2 border-stone-300 bg-white px-4 text-sm font-bold"
          >
            <option value="">All Districts</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Facility-Level QR Preview */}
      <div className="rounded-3xl border-2 border-teal-200 bg-teal-50/60 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold uppercase text-teal-800">
              Facility-Level QR Identifiers ({inspected.ghat.ghatCode})
            </div>
            <h2 className="text-lg font-black text-stone-950">
              {inspected.ghat.name} — {inspected.ghat.districtName}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => openAsQrScan(inspected.ghat.ghatCode)}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-extrabold text-white"
          >
            <QrCode className="h-4 w-4" />
            <span>Open {inspected.ghat.ghatCode} Visitor Screen</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {inspected.facilities.map((fac) => (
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
      </div>

      {/* Ghat Cards Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ghats.map((ghat) => (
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
                Scan & Open
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
