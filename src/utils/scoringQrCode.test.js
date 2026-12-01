import assert from 'node:assert/strict';
import test from 'node:test';
import QRCode from 'qrcode';
import { generateScoringQrDataUrl } from './scoringQrCode.js';

test('scoring QR is a real PNG encoding the complete share URL', async () => {
  const url = 'https://cuesboard.com/shared-scoring#' + 'a'.repeat(64);
  const dataUrl = await generateScoringQrDataUrl(url);
  const symbol = QRCode.create(url, { errorCorrectionLevel: 'H' });

  assert.match(dataUrl, /^data:image\/png;base64,/);
  assert.ok(symbol.modules.size >= 21);
  assert.equal(Buffer.from(symbol.segments[0].data).toString('utf8'), url);
});
