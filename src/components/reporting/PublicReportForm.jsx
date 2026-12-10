import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PhoneCall,
  Camera,
  MapPin,
  CheckCircle2,
  Copy,
  Check,
  AlertTriangle,
  WifiOff,
  Loader2,
} from 'lucide-react';
import {
  INCIDENT_CATEGORIES,
  CATEGORY_BY_CODE,
  EMERGENCY_NUMBER,
} from '../../utils/constants';
import { compressImageFile } from '../../utils/imageCompressor';
import { submitIncident } from '../../services/incidentService';
import {
  clearReportDraft,
  loadReportDraft,
  saveReportDraft,
} from '../../utils/offlineQueue';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export default function PublicReportForm({
  ghat,
  zones = [],
  facilities = [],
  initialFacilityId = '',
  initialCategory = '',
}) {
  const isOnline = useOnlineStatus();
  const [selectedFacilityId, setSelectedFacilityId] = useState(initialFacilityId);
  const [selectedZoneId, setSelectedZoneId] = useState(() => {
    const fac = facilities.find((f) => f.id === initialFacilityId);
    return fac?.zone_id || zones[0]?.id || '';
  });
  const [category, setCategory] = useState(initialCategory || 'DRINKING_WATER_SHORTAGE');
  const [description, setDescription] = useState('');
  const [photoState, setPhotoState] = useState(null);
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [copiedToken, setCopiedToken] = useState(false);

  useEffect(() => {
    if (initialFacilityId) {
      setSelectedFacilityId(initialFacilityId);
      const fac = facilities.find((f) => f.id === initialFacilityId);
      if (fac?.zone_id) setSelectedZoneId(fac.zone_id);
    }
  }, [initialFacilityId, facilities]);

  useEffect(() => {
    if (initialCategory) setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    if (!ghat?.ghat_code) return;
    const draft = loadReportDraft(ghat.ghat_code);
    if (draft && !initialCategory) {
      if (draft.category) setCategory(draft.category);
      if (draft.description) setDescription(draft.description);
      if (draft.selectedFacilityId && !initialFacilityId) {
        setSelectedFacilityId(draft.selectedFacilityId);
      }
    }
  }, [ghat?.ghat_code]);

  useEffect(() => {
    if (!ghat?.ghat_code || receipt) return;
    saveReportDraft(ghat.ghat_code, {
      category,
      description,
      selectedFacilityId,
    });
  }, [ghat?.ghat_code, category, description, selectedFacilityId, receipt]);

  const categoryMeta = CATEGORY_BY_CODE[category];
  const isEmergency = Boolean(categoryMeta?.isEmergency);

  const handleFacilityChange = (facId) => {
    setSelectedFacilityId(facId);
    const fac = facilities.find((f) => f.id === facId);
    if (fac?.zone_id) setSelectedZoneId(fac.zone_id);
  };

  const handlePhotoChange = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotoState(compressed);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOptionalGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Device GPS unavailable; using QR-registered location.');
      return;
    }
    setGpsStatus('Fetching GPS precision...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setGpsStatus('Optional GPS precision attached.');
      },
      () => {
        setGpsStatus('GPS not permitted — continuing with QR-registered location.');
      },
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const result = await submitIncident({
        ghat_id: ghat.id,
        zone_id: selectedZoneId || null,
        facility_id: selectedFacilityId || null,
        category,
        description,
        photoFile: photoState?.file || null,
        photoDataUrl: photoState?.dataUrl || null,
        reporter_latitude: gpsCoords?.lat ?? null,
        reporter_longitude: gpsCoords?.lng ?? null,
      });

      clearReportDraft(ghat.ghat_code);
      setReceipt(result);
    } catch (err) {
      setError(err.message || 'Unable to submit incident.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt?.queuedOffline) {
    return (
      <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-5 space-y-3">
        <div className="flex items-start gap-3">
          <WifiOff className="h-6 w-6 text-amber-800 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-amber-950">Saved Offline — Pending Synchronization</h3>
            <p className="text-sm text-amber-900 mt-1">
              Your device is currently offline. This report has <strong>not</strong> reached the
              central operations control room yet (Local Queue ID:{' '}
              <code>{receipt.offlineEntry.localId}</code>). It will submit automatically once
              connectivity returns.
            </p>
            {isEmergency && (
              <div className="mt-3 rounded-xl bg-red-600 text-white p-3 text-sm font-medium">
                Offline queued reports are NOT an emergency dispatch. Call{' '}
                <a href={`tel:${EMERGENCY_NUMBER}`} className="underline font-bold">
                  {EMERGENCY_NUMBER}
                </a>{' '}
                or approach the nearest medical post immediately.
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setReceipt(null);
            setDescription('');
            setPhotoState(null);
          }}
          className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
        >
          Submit Another Report
        </button>
      </div>
    );
  }

  if (receipt?.incident) {
    const { incident, tracking_token: token, idempotentReplay } = receipt;
    const fac = facilities.find((f) => f.id === selectedFacilityId);
    const trackUrl = token
      ? `/track?code=${encodeURIComponent(incident.incident_code)}&token=${encodeURIComponent(token)}`
      : `/track?code=${encodeURIComponent(incident.incident_code)}`;

    return (
      <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-5 space-y-4">
        <div className="flex items-center gap-2.5 text-emerald-900">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
          <div>
            <h3 className="font-bold text-lg">
              {idempotentReplay
                ? 'Report Already Received'
                : 'Report Submitted to Control Room'}
            </h3>
            <p className="text-xs text-emerald-800">
              {idempotentReplay
                ? 'This submission was already recorded by the Control Room (duplicate retry prevented).'
                : 'Save your Incident ID and Tracking Token to follow live resolution without an account.'}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 bg-white rounded-xl border border-emerald-200 p-4 text-sm">
          <div>
            <div className="text-xs text-stone-500">Incident ID</div>
            <div className="font-mono font-bold text-stone-900">{incident.incident_code}</div>
          </div>
          <div>
            <div className="text-xs text-stone-500">Tracking Token</div>
            {token ? (
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-amber-800">{token}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(token);
                    setCopiedToken(true);
                    setTimeout(() => setCopiedToken(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-stone-300 px-2 py-0.5 text-xs hover:bg-stone-100"
                >
                  {copiedToken ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copiedToken ? 'Copied' : 'Copy'}
                </button>
              </div>
            ) : (
              <div className="text-xs text-stone-600">
                Issued on your original submission (not re-displayed for security).
              </div>
            )}
          </div>
          <div>
            <div className="text-xs text-stone-500">Location</div>
            <div className="font-medium text-stone-900">
              {ghat.ghat_code} — {ghat.name}
              {fac ? ` • ${fac.facility_name}` : ''}
            </div>
          </div>
          <div>
            <div className="text-xs text-stone-500">Category &amp; Status</div>
            <div className="font-medium text-stone-900">
              {CATEGORY_BY_CODE[incident.category]?.label || incident.category} •{' '}
              <span className="text-amber-800">{incident.status}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={trackUrl}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Track Complaint Status
          </Link>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              setDescription('');
              setPhotoState(null);
            }}
            className="inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Report Another Issue
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {isEmergency && (
        <div className="rounded-xl border-2 border-red-400 bg-red-50 p-4 text-red-950 space-y-2">
          <div className="flex items-start gap-2.5">
            <PhoneCall className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-bold text-red-900">
                Emergency Assistance Notice — Call {EMERGENCY_NUMBER} for Immediate Life-Safety Response
              </div>
              <p className="text-xs text-red-800 mt-1">
                Pushkaralu Connect escalates this report to the Medical Response Operator, but does
                not replace official emergency dispatch. If urgent, call{' '}
                <a href={`tel:${EMERGENCY_NUMBER}`} className="font-bold underline">
                  {EMERGENCY_NUMBER}
                </a>{' '}
                or alert the nearest medical booth.
              </p>
              {!isOnline && (
                <p className="mt-1.5 text-xs font-bold text-red-900">
                  WARNING: You are offline. Offline queued reports cannot alert the control room
                  until connectivity resumes.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Zone (Auto-detected / Select)
          </label>
          <select
            value={selectedZoneId}
            onChange={(e) => setSelectedZoneId(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          >
            <option value="">General Ghat Area</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Facility / Sub-location
          </label>
          <select
            value={selectedFacilityId}
            onChange={(e) => handleFacilityChange(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          >
            <option value="">Unspecified / Nearest Point</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.facility_name} ({f.facility_code})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-stone-700 mb-1.5">
          Issue or Assistance Category
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {INCIDENT_CATEGORIES.map((item) => {
            const active = category === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => setCategory(item.code)}
                className={`text-left rounded-xl border px-3 py-2.5 text-sm transition flex items-center justify-between gap-2 ${
                  active
                    ? item.isEmergency
                      ? 'border-red-600 bg-red-50 text-red-950 ring-1 ring-red-600 font-semibold'
                      : 'border-amber-700 bg-amber-50 text-amber-950 ring-1 ring-amber-700 font-semibold'
                    : 'border-stone-200 bg-white text-stone-800 hover:border-amber-400'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                    item.isEmergency
                      ? 'bg-red-600 text-white'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {item.defaultPriority}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-stone-700 mb-1">
          Short Description (Optional)
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what happened or exact landmark (e.g., near bathing steps 3)..."
          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
          <Camera className="h-4 w-4 text-amber-700" />
          <span>{photoState ? 'Change Photograph' : 'Attach Photograph'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoChange}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={handleOptionalGps}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
        >
          <MapPin className="h-4 w-4 text-sky-700" />
          Optional GPS Precision
        </button>

        {gpsStatus && <span className="text-xs text-stone-600">{gpsStatus}</span>}
      </div>

      {photoState && (
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 flex items-center gap-3">
          <img
            src={photoState.dataUrl}
            alt="Upload preview"
            className="h-16 w-16 rounded-lg object-cover border border-stone-300"
          />
          <div className="text-xs text-stone-700 space-y-0.5">
            <div className="font-semibold">Compressed Photo Ready</div>
            <div>
              {Math.round(photoState.originalSize / 1024)} KB →{' '}
              <strong>{Math.round(photoState.compressedSize / 1024)} KB</strong>
            </div>
            <button
              type="button"
              onClick={() => setPhotoState(null)}
              className="text-red-700 underline font-medium"
            >
              Remove photo
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-sm transition ${
          isEmergency
            ? 'bg-red-600 hover:bg-red-700'
            : 'bg-amber-700 hover:bg-amber-800'
        } disabled:opacity-60`}
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {isEmergency ? 'Submit Emergency Request' : 'Submit Report Without Login'}
      </button>
    </form>
  );
}
