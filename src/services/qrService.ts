import QRCode from 'qrcode';

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 240,
    margin: 2,
    color: {
      dark: '#203D32',
      light: '#FFFDF8',
    },
    errorCorrectionLevel: 'M',
  });
}

export function buildTableMenuUrl(
  tableNumber: string | number,
  networkOrigin?: string
): string {
  const browserOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const isLocalhost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);

  const base =
    networkOrigin && networkOrigin.trim()
      ? networkOrigin.trim().replace(/\/+$/, '')
      : !isLocalhost && browserOrigin
      ? browserOrigin
      : 'https://menupulse.app';

  return `${base}/menu?table=${encodeURIComponent(String(tableNumber))}`;
}
