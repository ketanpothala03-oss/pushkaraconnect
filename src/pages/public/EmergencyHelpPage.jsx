import { useEffect, useState } from 'react'
import { PhoneCall, Volume2, AlertOctagon } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { PictureButton } from '../../components/common/PictureButton'
import { TrackingReceipt } from '../../components/reporting/TrackingReceipt'

export function EmergencyHelpPage() {
  const {
    text,
    resolvedGhat,
    activeQr,
    submitIncidentOnline,
    offlineQueue,
    screenReader,
    readCurrentScreen,
  } = useAppState()
  const [createdEmergency, setCreatedEmergency] = useState(null)

  useEffect(() => {
    if (screenReader.autoReadScreen) {
      readCurrentScreen('emergency')
    }
  }, [screenReader.autoReadScreen, readCurrentScreen])

  const sendUrgentAlert = (categoryId, label) => {
    if (!offlineQueue.isOnline) {
      screenReader.speak(text.offlineEmergencyWarning)
      return
    }
    const created = submitIncidentOnline({
      ghatCode: resolvedGhat.ghat.ghatCode,
      ghatName: resolvedGhat.ghat.name,
      districtName: resolvedGhat.ghat.districtName,
      zoneCode: 'ZA',
      zoneName: resolvedGhat.ghat.zones[0]?.name || 'Zone A',
      facilityCode: resolvedGhat.matchedFacility?.facilityCode || 'MD01',
      facilityName: resolvedGhat.matchedFacility?.facilityName || 'Medical & First-Aid Tent 01',
      latitude: resolvedGhat.ghat.latitude,
      longitude: resolvedGhat.ghat.longitude,
      category: categoryId,
      description: `Urgent ${label} requested via 1-tap Emergency screen.`,
      priority: 'P0',
      sourceQr: activeQr,
    })
    setCreatedEmergency(created)
    screenReader.speak(
      `Urgent medical alert sent to ${resolvedGhat.ghat.name} control room. For immediate ambulance, also dial 1 1 2.`,
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border-4 border-red-500 bg-red-50 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertOctagon className="h-9 w-9 shrink-0 text-red-700" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-red-950">
                {text.homeCards.emergencyTitle}
              </h1>
              <p className="mt-1 text-base font-bold text-red-900">
                {text.emergencyBanner}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => readCurrentScreen('emergency')}
            className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-teal-700 px-4 py-2 font-bold text-white"
          >
            <Volume2 className="h-5 w-5" />
            <span>{text.listenScreen}</span>
          </button>
        </div>

        {!offlineQueue.isOnline && (
          <div className="mt-4 rounded-2xl border-2 border-red-700 bg-white p-4 font-black text-red-900">
            {text.offlineEmergencyWarning}
          </div>
        )}

        {/* Direct 112 Call Button */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <a
            href="tel:112"
            className="flex min-h-[76px] items-center gap-4 rounded-3xl border-2 border-red-800 bg-red-700 p-4 text-white shadow-md hover:bg-red-800"
          >
            <img
              src="/images/buttons/emergency-112.svg"
              alt=""
              className="h-14 w-14 rounded-2xl bg-white p-1"
            />
            <div>
              <div className="text-xl font-black">{text.call112}</div>
              <div className="text-sm font-bold text-red-100">
                National Emergency Ambulance & Police
              </div>
            </div>
            <PhoneCall className="ml-auto h-7 w-7 shrink-0" />
          </a>

          <a
            href="tel:108"
            className="flex min-h-[76px] items-center gap-4 rounded-3xl border-2 border-red-400 bg-white p-4 text-red-950 shadow-sm hover:bg-red-100"
          >
            <img
              src="/images/buttons/medical.svg"
              alt=""
              className="h-14 w-14 rounded-2xl"
            />
            <div>
              <div className="text-xl font-black">Call 108 Ambulance</div>
              <div className="text-sm font-bold text-stone-700">
                {resolvedGhat.ghat.name} ({resolvedGhat.ghat.ghatCode})
              </div>
            </div>
            <PhoneCall className="ml-auto h-7 w-7 shrink-0 text-red-700" />
          </a>
        </div>
      </div>

      {createdEmergency ? (
        <TrackingReceipt
          incident={createdEmergency}
          onReportAnother={() => setCreatedEmergency(null)}
        />
      ) : (
        <div className="space-y-3 rounded-3xl border-2 border-stone-200 bg-white p-5">
          <h2 className="text-xl font-black text-stone-950">
            1-Tap Ghat Medical Coordinator Alert
          </h2>
          <p className="text-sm font-medium text-stone-700">
            Sends your exact location ({resolvedGhat.ghat.name}) to the ghat medical tent right away.
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <PictureButton
              image="/images/buttons/medical.svg"
              title="Medical Doctor / First Aid"
              subtitle="Someone fell sick or got hurt"
              badge="P0 URGENT"
              tone="red"
              onClick={() => sendUrgentAlert('medical-emergency', 'Medical Emergency')}
            />
            <PictureButton
              image="/images/buttons/accessibility.svg"
              title="Need Stretcher Now"
              subtitle="Patient cannot walk"
              badge="P0 URGENT"
              tone="red"
              onClick={() => sendUrgentAlert('stretcher-assistance', 'Stretcher')}
            />
            <PictureButton
              image="/images/buttons/medical.svg"
              title="Ambulance Access Help"
              subtitle="Guide ambulance to our ghat spot"
              badge="P0 URGENT"
              tone="red"
              onClick={() => sendUrgentAlert('ambulance-assistance', 'Ambulance')}
            />
          </div>
        </div>
      )}
    </div>
  )
}
