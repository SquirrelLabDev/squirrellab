// Lecture de QR codes dans la page (caméra via getUserMedia, décodage jsQR) : le joueur enchaîne les
// QR codes sans quitter la page ni rouvrir l'appareil photo. jsQR est chargé à la demande.

let decoderPromise = null;
function loadDecoder() {
  if (!decoderPromise) decoderPromise = import('jsqr').then((m) => m.default);
  return decoderPromise;
}

const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

// region : partie de l'image source à analyser (toute l'image par défaut).
function decode(jsQR, source, sw, sh, maxSide, tryInverted, region = { x: 0, y: 0, w: sw, h: sh }) {
  const scale = Math.min(1, maxSide / Math.max(region.w, region.h));
  const w = Math.max(1, Math.round(region.w * scale));
  const h = Math.max(1, Math.round(region.h * scale));
  canvas.width = w;
  canvas.height = h;
  ctx.drawImage(source, region.x, region.y, region.w, region.h, 0, 0, w, h);
  const result = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, {
    inversionAttempts: tryInverted ? 'attemptBoth' : 'dontInvert',
  });
  return result ? result.data : null;
}

// Zone de la vidéo située sous le cadre de visée (centré, vidéo en object-fit: cover), élargie par `margin`.
// Analyser l'image entière ne marche pas : avec deux QR codes visibles, jsQR n'en lit souvent aucun.
function aimedRegion(video, frame, margin) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const cover = Math.max(video.clientWidth / vw, video.clientHeight / vh);
  const side = Math.min(vw, vh, (frame.offsetWidth * margin) / cover);
  return { x: (vw - side) / 2, y: (vh - side) / 2, w: side, h: side };
}

export function cameraSupported() {
  return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

// Démarre la caméra arrière sur `video` et appelle onText(texte) pour chaque QR code lu dans le cadre
// `frame`, ou onText(null) quand il n'y en a pas. Si onText renvoie true, le scan s'arrête. Renvoie { stop }.
export async function startCameraScan(video, frame, onText) {
  const jsQR = await loadDecoder();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  video.srcObject = stream;
  video.muted = true;
  video.setAttribute('playsinline', '');
  await video.play();

  let stopped = false;
  let timer = null;
  const stop = () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
  };

  let ticks = 0;
  const tick = () => {
    if (stopped) return;
    if (video.readyState >= 2 && video.videoWidth > 0) {
      // Une image sur deux, zone élargie : un QR tenu de très près déborde du cadre.
      const margin = ticks++ % 2 ? 1.9 : 1.15;
      const text = decode(jsQR, video, video.videoWidth, video.videoHeight, 720, false, aimedRegion(video, frame, margin));
      if (onText(text) === true) return stop();
    }
    timer = setTimeout(tick, 150);
  };
  tick();
  return { stop };
}

// Secours quand la caméra est refusée ou indisponible : décode une photo prise avec l'appareil.
export async function decodePhoto(file) {
  const jsQR = await loadDecoder();
  const bitmap = await createImageBitmap(file);
  try {
    return decode(jsQR, bitmap, bitmap.width, bitmap.height, 1600, true);
  } finally {
    if (bitmap.close) bitmap.close();
  }
}

// Extrait { g, s } d'un QR code du jeu ; null pour tout autre contenu.
export function parseGameTarget(text) {
  try {
    const url = new URL(text);
    if (!/^\/qr\/?$/.test(url.pathname)) return null;
    if (url.origin !== location.origin && url.hostname !== 'squirrellab.fr') return null;
    const g = (url.searchParams.get('g') || '').trim();
    const s = (url.searchParams.get('s') || '').trim();
    return g && s ? { g, s } : null;
  } catch {
    return null;
  }
}
