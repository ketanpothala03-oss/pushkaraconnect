import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  QrCode,
  ShieldAlert,
  Wrench,
  Search,
  Settings,
  ArrowRight,
  PhoneCall,
} from 'lucide-react';
import QrPreviewCard from '../../components/common/QrPreviewCard';
import { EMERGENCY_NUMBER } from '../../utils/constants';

const FEATURED_QRS = [
  {
    identifier: 'GH-001',
    targetType: 'GHAT',
    title: 'Rajahmundry Pushkar Ghat',
    subtitle: 'East Godavari • Ghat-level QR',
  },
  {
    identifier: 'GH-024',
    targetType: 'GHAT',
    title: 'Saraswati Ghat (GH-024)',
    subtitle: 'Eluru / Corridor • Ghat-level QR',
  },
  {
    identifier: 'QR-GH024-ZA-DW01',
    targetType: 'FACILITY',
    title: 'Drinking-Water Station 01',
    subtitle: 'GH-024 Zone A • Facility-level QR',
  },
  {
    identifier: 'QR-GH024-ZA-MED01',
    targetType: 'FACILITY',
    title: 'Medical Assistance Point',
    subtitle: 'GH-024 Zone A • Facility-level QR',
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [qrInput, setQrInput] = useState('GH-024');

  const handleOpenQr = (e) => {
    e.preventDefault();
    const val = qrInput.trim().toUpperCase();
    if (!val) return;
    if (val.startsWith('QR-')) {
      navigate(`/qr/${encodeURIComponent(val)}`);
    } else {
      navigate(`/g/${encodeURIComponent(val)}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-900">
              Godavari Pushkaralu 2027 • 500 Ghats Operational Network
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
              Pushkaralu Connect — QR Public Reporting &amp; Field Coordination
            </h1>
            <p className="text-sm text-stone-700 leading-relaxed">
              Scan any ghat or facility QR code to view nearby sanitation, drinking water, crowd
              corridors, accessibility, and emergency assistance points — and report issues without
              login. Reports flow directly to the Control Room for department routing and field
              response.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/g/GH-024"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 shadow-sm"
              >
                <QrCode className="h-4 w-4" />
                Open Ghat GH-024 Public Page
              </Link>
              <Link
                to="/operations"
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 shadow-sm"
              >
                <ShieldAlert className="h-4 w-4" />
                Open Control Room
              </Link>
              <Link
                to="/worker"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-50"
              >
                <Wrench className="h-4 w-4" />
                Field Worker Console
              </Link>
            </div>
          </div>

          <form
            onSubmit={handleOpenQr}
            className="w-full lg:w-96 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3"
          >
            <div className="text-xs font-bold uppercase tracking-wide text-stone-600">
              Simulate QR Code Scan (Any of 500 Ghats)
            </div>
            <p className="text-xs text-stone-500">
              Enter a Ghat ID (<code>GH-001</code> to <code>GH-500</code>) or Facility QR (
              <code>QR-GH024-ZA-WR01</code>).
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="e.g. GH-024 or QR-GH024-ZA-DW01"
                className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm font-mono uppercase focus:border-amber-600 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-amber-800"
              >
                Go <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-900">
              <PhoneCall className="h-4 w-4 text-red-600 shrink-0" />
              <span>
                Life-threatening emergency? Call <strong>{EMERGENCY_NUMBER}</strong> immediately.
              </span>
            </div>
          </form>
        </div>
      </section>

      {/* Role Portals */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/g/GH-001"
          className="rounded-2xl border border-stone-200 bg-white p-4 hover:border-amber-400 transition shadow-sm space-y-1.5"
        >
          <QrCode className="h-5 w-5 text-amber-700" />
          <h3 className="font-bold text-stone-900">Public QR Directory</h3>
          <p className="text-xs text-stone-600">
            Mobile-first ghat facilities map and no-login incident submission.
          </p>
        </Link>

        <Link
          to="/track"
          className="rounded-2xl border border-stone-200 bg-white p-4 hover:border-amber-400 transition shadow-sm space-y-1.5"
        >
          <Search className="h-5 w-5 text-sky-700" />
          <h3 className="font-bold text-stone-900">Public Status Tracking</h3>
          <p className="text-xs text-stone-600">
            Track any complaint from submission to verified resolution with your token.
          </p>
        </Link>

        <Link
          to="/operations"
          className="rounded-2xl border border-stone-200 bg-white p-4 hover:border-amber-400 transition shadow-sm space-y-1.5"
        >
          <ShieldAlert className="h-5 w-5 text-red-600" />
          <h3 className="font-bold text-stone-900">Central Operations Room</h3>
          <p className="text-xs text-stone-600">
            Live incident map, P0 emergency alerts, duplicate linking, and worker matching.
          </p>
        </Link>

        <Link
          to="/admin"
          className="rounded-2xl border border-stone-200 bg-white p-4 hover:border-amber-400 transition shadow-sm space-y-1.5"
        >
          <Settings className="h-5 w-5 text-emerald-700" />
          <h3 className="font-bold text-stone-900">Admin &amp; 500-Ghat Registry</h3>
          <p className="text-xs text-stone-600">
            Browse all 500 ghats, generate facility QR codes, and configure routing rules.
          </p>
        </Link>
      </section>

      {/* Scannable Demo QR Codes */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-stone-900">Scannable Demo QR Codes</h2>
            <p className="text-xs text-stone-600">
              Ghat-level QR codes open the service directory; Facility-level QR codes pre-select
              the exact sub-location.
            </p>
          </div>
          <Link to="/admin" className="text-xs font-semibold text-amber-800 hover:underline">
            View full QR Registry →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURED_QRS.map((qr) => (
            <QrPreviewCard key={qr.identifier} {...qr} />
          ))}
        </div>
      </section>
    </div>
  );
}
