import QRCode from 'qrcode';

export function buildPublicQrUrl(identifier, targetType = 'GHAT') {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://pushkaralu-connect.pages.dev';
  if (targetType === 'FACILITY') {
    return `${origin}/qr/${encodeURIComponent(identifier)}`;
  }
  return `${origin}/g/${encodeURIComponent(identifier)}`;
}

export async function generateQrSvg(text) {
  return QRCode.toString(text, {
    type: 'svg',
    margin: 2,
    width: 180,
    color: {
      dark: '#1c1917',
      light: '#ffffff',
    },
  });
}
