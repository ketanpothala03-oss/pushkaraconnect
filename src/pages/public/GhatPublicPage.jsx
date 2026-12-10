import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin,
  PhoneCall,
  QrCode,
  AlertCircle,
  Loader2,
  Navigation,
} from 'lucide-react';
import { resolveGhatOrQr } from '../../services/facilityService';
import IncidentMap from '../../components/map/IncidentMap';
import PublicReportForm from '../../components/reporting/PublicReportForm';
import { EMERGENCY_NUMBER, FACILITY_TYPE_LABELS } from '../../utils/constants';

export default function GhatPublicPage() {
  const { ghatCode, qrIdentifier } = useParams();
  const lookupKey = qrIdentifier || ghatCode || 'GH-024';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [preselectedFacilityId, setPreselectedFacilityId] = useState('');
  const [preselectedCategory, setPreselectedCategory] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    resolveGhatOrQr(lookupKey)
      .then((res) => {
        if (!active) return;
        setData(res);
        setPreselectedFacilityId(res.selectedFacility?.id || '');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not resolve QR location.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lookupKey]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-stone-600 gap-2 text-sm">
        <Loader2 className="h-5 w-5 animate-spin text-amber-700" />
        Resolving QR location ({lookupKey})...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-lg mx-auto rounded-2xl border border-red-200 bg-white p-6 text-center space-y-3">
        <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
        <h2 className="font-bold text-stone-900">Unrecognized QR Identifier</h2>
        <p className="text-sm text-stone-600">{error}</p>
        <Link
          to="/"
          className="inline-block rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Return to QR Hub
        </Link>
      </div>
    );
  }

  const { ghat, zones, facilities, selectedFacility, qrType } = data;

  const quickReportFacility = (facility) => {
    setPreselectedFacilityId(facility.id);
    if (facility.facility_type === 'EMERGENCY') {
      setPreselectedCategory('MEDICAL_ASSISTANCE');
    } else if (facility.facility_type === 'SANITATION') {
      setPreselectedCategory('TOILET_CLEANING');
    } else if (facility.facility_type === 'PUBLIC_UTILITY') {
      setPreselectedCategory('DRINKING_WATER_SHORTAGE');
    } else if (facility.facility_type === 'CROWD_MANAGEMENT') {
      setPreselectedCategory('BARRICADE_DAMAGE');
    } else if (facility.facility_type === 'ACCESSIBILITY') {
      setPreselectedCategory('WHEELCHAIR_ASSISTANCE');
    }
    document.getElementById('public-report-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-5">
      {/* Location Identity Banner */}
      <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
              <QrCode className="h-3.5 w-3.5" />
              {qrType === 'FACILITY'
                ? `Facility QR: ${selectedFacility?.public_qr_identifier}`
                : `Ghat QR: ${ghat.ghat_code}`}
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900 mt-1.5">
              {ghat.ghat_code} — {ghat.name}
            </h1>
            <p className="text-xs text-stone-600 flex items-center gap-1 mt-0.5">
              <MapPin className="h-3.5 w-3.5 text-amber-700" />
              {ghat.district?.name || 'Godavari'} District • {ghat.address} • Status:{' '}
              <strong className="text-emerald-700">{ghat.operational_status}</strong>
            </p>
            {selectedFacility && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-sky-50 border border-sky-200 px-2.5 py-1 text-xs font-semibold text-sky-900">
                Identified Sub-Location: {selectedFacility.facility_name} (
                {selectedFacility.facility_code})
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={`tel:${EMERGENCY_NUMBER}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 shadow-sm"
            >
              <PhoneCall className="h-4 w-4" />
              Emergency {EMERGENCY_NUMBER}
            </a>
            <a
              href={`https://www.openstreetmap.org/?mlat=${ghat.latitude}&mlon=${ghat.longitude}#map=17/${ghat.latitude}/${ghat.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              <Navigation className="h-3.5 w-3.5" />
              Directions
            </a>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Report Form */}
        <section
          id="public-report-section"
          className="lg:col-span-7 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div>
            <h2 className="text-lg font-bold text-stone-900">Report an Issue or Request Help</h2>
            <p className="text-xs text-stone-600">
              No login required. Location is automatically attached from your scanned QR code.
            </p>
          </div>
          <PublicReportForm
            ghat={ghat}
            zones={zones}
            facilities={facilities}
            initialFacilityId={preselectedFacilityId}
            initialCategory={preselectedCategory}
          />
        </section>

        {/* Right: Ghat Service Directory & Map */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-stone-900">Ghat &amp; Facility Map</h2>
            <IncidentMap
              facilities={facilities}
              center={[ghat.latitude, ghat.longitude]}
              zoom={16}
              heightClass="h-60"
            />
            <p className="text-[11px] text-stone-500">
              Coordinates: {ghat.latitude.toFixed(5)}, {ghat.longitude.toFixed(5)}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-stone-900">
              Service Directory ({facilities.length} Facilities)
            </h2>
            <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
              {zones.map((zone) => {
                const zoneFacilities = facilities.filter((f) => f.zone_id === zone.id);
                return (
                  <div key={zone.id} className="space-y-1.5">
                    <div className="text-xs font-bold text-amber-900 bg-amber-50 rounded-lg px-2.5 py-1.5">
                      {zone.name}
                    </div>
                    {zoneFacilities.map((fac) => (
                      <div
                        key={fac.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                          preselectedFacilityId === fac.id
                            ? 'border-amber-600 bg-amber-50/50'
                            : 'border-stone-200'
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-stone-900">{fac.facility_name}</div>
                          <div className="text-[11px] text-stone-500">
                            {FACILITY_TYPE_LABELS[fac.facility_type] || fac.facility_type} •{' '}
                            <code>{fac.public_qr_identifier}</code>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => quickReportFacility(fac)}
                          className="shrink-0 rounded-lg border border-amber-700 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-700 hover:text-white transition"
                        >
                          Select
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
