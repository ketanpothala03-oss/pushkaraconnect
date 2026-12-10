import { useNavigate } from 'react-router-dom'
import { useAppState } from '../../hooks/useAppState'
import { QrScannerView } from '../../components/reporting/QrScannerView'
import { PictureButton } from '../../components/common/PictureButton'

export function QrScannerPage() {
  const { text, setActiveQr } = useAppState()
  const navigate = useNavigate()

  const handleQrDetected = (parsed) => {
    if (parsed?.ghatCode) {
      setActiveQr(parsed.facilityQr || parsed.ghatCode)
    }
    navigate(parsed?.targetPath || '/report')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <QrScannerView onQrDetected={handleQrDetected} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <PictureButton
          image="/images/buttons/emergency-112.svg"
          title={text.homeCards.emergencyTitle}
          subtitle={text.homeCards.emergencySub}
          badge={text.urgentBadge}
          tone="red"
          audioKey="home_emergency_card"
          speechText={`${text.homeCards.emergencyTitle}. ${text.homeCards.emergencySub}`}
          onClick={() => navigate('/emergency')}
        />

        <PictureButton
          image="/images/buttons/track.jpg"
          title={text.homeCards.trackTitle}
          subtitle={text.homeCards.trackSub}
          tone="indigo"
          audioKey="home_track_card"
          speechText={`${text.homeCards.trackTitle}. ${text.homeCards.trackSub}`}
          onClick={() => navigate('/track')}
        />
      </div>
    </div>
  )
}
