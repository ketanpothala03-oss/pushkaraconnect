import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useAppState } from '../../hooks/useAppState'
import { PublicHomePage } from './PublicHomePage'

/**
 * Resolves /ghat/:qrId (e.g. /ghat/GH-024 or /ghat/GH-024-ZA-W01)
 * and renders the ghat-specific public interface.
 */
export function QrLandingPage() {
  const { qrId } = useParams()
  const { setActiveQr } = useAppState()

  useEffect(() => {
    if (qrId) {
      setActiveQr(decodeURIComponent(qrId).toUpperCase())
    }
  }, [qrId, setActiveQr])

  return <PublicHomePage />
}
