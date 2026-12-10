import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings, QrCode, Plus, RotateCcw } from 'lucide-react';
import {
  listDepartments,
  listDistricts,
  listGhats,
  listQrRegistry,
  registerFacilityAndQr,
  resolveGhatOrQr,
  updateDepartmentCategories,
} from '../../services/facilityService';
import { resetDemoState } from '../../services/demoStore';
import { isSupabaseConfigured } from '../../services/supabase';
import { FACILITY_TYPE_LABELS, INCIDENT_CATEGORIES } from '../../utils/constants';
import QrPreviewCard from '../../components/common/QrPreviewCard';

export default function AdminConsolePage() {
  const [districts, setDistricts] = useState([]);
  const [ghats, setGhats] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [qrItems, setQrItems] = useState([]);
  const [search, setSearch] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [tab, setTab] = useState('ghats');

  // New Facility QR form
  const [targetGhatCode, setTargetGhatCode] = useState('GH-024');
  const [zonesForGhat, setZonesForGhat] = useState([]);
  const [targetGhatObj, setTargetGhatObj] = useState(null);
  const [newFac, setNewFac] = useState({
    zoneId: '',
    facilityCode: 'WR09',
    facilityName: 'Mobile Washroom 09',
    facilityType: 'SANITATION',
  });
  const [createdQr, setCreatedQr] = useState(null);
  const [formError, setFormError] = useState('');

  const loadData = useCallback(async () => {
    const [dList, gList, deptList, qrList] = await Promise.all([
      listDistricts(),
      listGhats({ search, districtId, limit: 500 }),
      listDepartments(),
      listQrRegistry({ search, limit: 60 }),
    ]);
    setDistricts(dList);
    setGhats(gList);
    setDepartments(deptList);
    setQrItems(qrList);
  }, [search, districtId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setFormError('');
    resolveGhatOrQr(targetGhatCode)
      .then((res) => {
        setTargetGhatObj(res.ghat);
        setZonesForGhat(res.zones || []);
        setNewFac((f) => ({ ...f, zoneId: res.zones?.[0]?.id || '' }));
      })
      .catch((err) => {
        setTargetGhatObj(null);
        setZonesForGhat([]);
        setNewFac((f) => ({ ...f, zoneId: '' }));
        setFormError(err.message || 'Ghat not found.');
      });
  }, [targetGhatCode]);

  const handleCreateFacility = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!targetGhatObj) {
      setFormError('Select a valid ghat code first.');
      return;
    }
    const chosenZoneId = newFac.zoneId || zonesForGhat[0]?.id || '';
    if (!chosenZoneId) {
      setFormError('No zone is configured for this ghat. Run migration 006 or select a ghat with zones.');
      return;
    }
    try {
      const fac = await registerFacilityAndQr({
        ghatId: targetGhatObj.id,
        zoneId: chosenZoneId,
        facilityCode: newFac.facilityCode,
        facilityName: newFac.facilityName,
        facilityType: newFac.facilityType,
        latitude: targetGhatObj.latitude,
        longitude: targetGhatObj.longitude,
      });
      setCreatedQr(fac);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Unable to register facility QR.');
    }
  };

  const toggleCategoryForDept = async (dept, categoryCode) => {
    const has = dept.supported_categories.includes(categoryCode);
    const next = has
      ? dept.supported_categories.filter((c) => c !== categoryCode)
      : [...dept.supported_categories, categoryCode];
    await updateDepartmentCategories(dept.id, next);
    await loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
            <Settings className="h-5 w-5 text-amber-700" />
            Admin, 500-Ghat Directory &amp; QR Registry
          </h1>
          <p className="text-xs text-stone-600">
            Manage all 500 ghats, generate facility-level QR codes, and configure category routing.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            ['ghats', `500 Ghats (${ghats.length})`],
            ['qr', 'QR Registry & Generator'],
            ['routing', 'Department Routing'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === key
                  ? 'bg-amber-700 text-white'
                  : 'bg-white border border-stone-300 text-stone-700'
              }`}
            >
              {label}
            </button>
          ))}
          {!isSupabaseConfigured && (
            <button
              type="button"
              onClick={() => {
                resetDemoState();
                loadData();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Store
            </button>
          )}
        </div>
      </div>

      {tab === 'ghats' && (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by GH-001..GH-500, ghat name, sector..."
              className="flex-1 min-w-52 rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
            <select
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
              className="rounded-lg border border-stone-300 px-3 py-2 text-xs"
            >
              <option value="">All 5 Districts</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto max-h-[32rem]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-stone-100 text-stone-600 uppercase text-[11px]">
                <tr>
                  <th className="px-3 py-2">Ghat Code</th>
                  <th className="px-3 py-2">Ghat Name</th>
                  <th className="px-3 py-2">District</th>
                  <th className="px-3 py-2">Coordinates</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">QR Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {ghats.slice(0, 120).map((g) => (
                  <tr key={g.id} className="hover:bg-amber-50/40">
                    <td className="px-3 py-2 font-mono font-bold text-stone-900">{g.ghat_code}</td>
                    <td className="px-3 py-2 font-medium text-stone-900">{g.name}</td>
                    <td className="px-3 py-2 text-stone-600">{g.district?.name}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-stone-500">
                      {g.latitude.toFixed(4)}, {g.longitude.toFixed(4)}
                    </td>
                    <td className="px-3 py-2">
                      <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-semibold">
                        {g.operational_status}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        to={`/g/${g.ghat_code}`}
                        className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Open Public Page
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ghats.length > 120 && (
              <p className="text-[11px] text-stone-500 pt-2">
                Showing first 120 of {ghats.length} matching ghats. Narrow search to inspect
                specific ghats up to GH-500.
              </p>
            )}
          </div>
        </section>
      )}

      {tab === 'qr' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleCreateFacility}
            className="lg:col-span-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3 h-fit"
          >
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-amber-700" />
              Register Secondary Facility QR Code
            </h2>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Ghat Code</label>
              <input
                type="text"
                value={targetGhatCode}
                onChange={(e) => setTargetGhatCode(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Zone</label>
              <select
                value={newFac.zoneId}
                onChange={(e) => setNewFac((f) => ({ ...f, zoneId: e.target.value }))}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
              >
                {zonesForGhat.length === 0 ? (
                  <option value="">No zones available for this ghat</option>
                ) : (
                  zonesForGhat.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Facility Code
                </label>
                <input
                  type="text"
                  value={newFac.facilityCode}
                  onChange={(e) => setNewFac((f) => ({ ...f, facilityCode: e.target.value }))}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Type</label>
                <select
                  value={newFac.facilityType}
                  onChange={(e) => setNewFac((f) => ({ ...f, facilityType: e.target.value }))}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                >
                  {Object.entries(FACILITY_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Facility Name
              </label>
              <input
                type="text"
                value={newFac.facilityName}
                onChange={(e) => setNewFac((f) => ({ ...f, facilityName: e.target.value }))}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {formError}
              </div>
            )}
            <button
              type="submit"
              disabled={!targetGhatObj || zonesForGhat.length === 0}
              className="w-full rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
            >
              Generate Facility &amp; QR Entry
            </button>

            {createdQr && (
              <div className="pt-2">
                <QrPreviewCard
                  identifier={createdQr.public_qr_identifier}
                  targetType="FACILITY"
                  title={createdQr.facility_name}
                  subtitle={`${targetGhatObj?.ghat_code} • Newly Registered`}
                />
              </div>
            )}
          </form>

          <div className="lg:col-span-7 grid gap-3 sm:grid-cols-2">
            {qrItems.slice(0, 8).map((item) => (
              <QrPreviewCard
                key={item.id}
                identifier={item.public_qr_identifier}
                targetType={item.target_type}
                title={item.facility?.facility_name || item.ghat?.name || item.public_qr_identifier}
                subtitle={`${item.ghat?.ghat_code || ''} • ${item.target_type}`}
              />
            ))}
          </div>
        </div>
      )}

      {tab === 'routing' && (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-stone-900">
            Configurable Category → Department Routing
          </h2>
          <div className="space-y-3">
            {departments.map((dept) => (
              <div key={dept.id} className="rounded-xl border border-stone-200 p-3 space-y-2">
                <div className="font-bold text-sm text-stone-900">{dept.department_name}</div>
                <div className="flex flex-wrap gap-1.5">
                  {INCIDENT_CATEGORIES.map((cat) => {
                    const active = dept.supported_categories.includes(cat.code);
                    return (
                      <button
                        key={cat.code}
                        type="button"
                        onClick={() => toggleCategoryForDept(dept, cat.code)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition ${
                          active
                            ? 'bg-amber-700 text-white border-amber-700'
                            : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-amber-400'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
