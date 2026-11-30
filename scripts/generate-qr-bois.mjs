import QRCode from 'qrcode';
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const URL_BOIS = 'https://squirrellab.fr/creations/bois';
const outDir = join(dirname(fileURLToPath(import.meta.url)), '../asset/QR Codes');
mkdirSync(outDir, { recursive: true });

// Niveau H (30 % de redondance) : le code reste lisible même rayé ou taché de sciure.
const opts = { errorCorrectionLevel: 'H', margin: 4, color: { dark: '#000000', light: '#ffffff' } };

await QRCode.toFile(join(outDir, 'qr-bois.png'), URL_BOIS, { ...opts, width: 1200 });
await QRCode.toFile(join(outDir, 'qr-bois.svg'), URL_BOIS, { ...opts, type: 'svg' });
console.log('OK', URL_BOIS, '->', outDir);
