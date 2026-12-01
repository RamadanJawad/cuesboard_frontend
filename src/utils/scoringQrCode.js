import QRCode from 'qrcode';

export function generateScoringQrDataUrl(url) {
  if (typeof url !== 'string' || !url) return Promise.reject(new TypeError('A scoring URL is required.'));
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: 'H',
    margin: 4,
    width: 320,
    color: { dark: '#0A0B0D', light: '#FFF9FA' },
  });
}
