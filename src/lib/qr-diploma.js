// Diplôme dessiné sur un canvas (A4 paysage, 150 dpi) : on peut l'afficher, le télécharger en PNG ou le
// transmettre tel quel par WhatsApp / SMS / e-mail, ce qu'un document HTML imprimable ne permet pas.

const W = 1754;
const H = 1240;
const ACCENT = '#e07840';

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Découpe un texte en lignes qui tiennent dans maxWidth avec la police courante du contexte.
function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

const ordinal = (n) => (n === 1 ? '1re' : `${n}e`);

// data : { teamName, gameName, rank, finished, durationText, progress, total, dateText }
export async function drawDiploma(data, logoUrl = '/logo.png') {
  const podium = data.finished && data.rank <= 3;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#fffaf5';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = podium ? 14 : 8;
  ctx.strokeRect(60, 60, W - 120, H - 120);
  ctx.lineWidth = 3;
  ctx.strokeRect(84, 84, W - 168, H - 168);

  const logo = await loadImage(logoUrl);
  if (logo) ctx.drawImage(logo, W / 2 - 55, 130, 110, 110);

  ctx.font = '96px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  ctx.fillStyle = '#000';
  ctx.fillText(podium ? ['🥇', '🥈', '🥉'][data.rank - 1] : '🐿️', W / 2, 365);

  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 84px "Segoe UI",Arial,sans-serif';
  ctx.fillText(podium ? "Diplôme d'honneur" : 'Diplôme de participation', W / 2, 480);

  ctx.fillStyle = '#777';
  ctx.font = '34px "Segoe UI",Arial,sans-serif';
  ctx.fillText("DÉCERNÉ À L'ÉQUIPE", W / 2, 545);

  // Le nom d'équipe est libre : on réduit la police jusqu'à ce qu'il tienne sur 2 lignes.
  let size = 104;
  let nameLines;
  do {
    ctx.font = `bold ${size}px "Segoe UI",Arial,sans-serif`;
    nameLines = wrap(ctx, data.teamName, W - 380);
    size -= 6;
  } while (nameLines.length > 2 && size > 44);
  ctx.fillStyle = '#111';
  const lineHeight = size + 6 + 20;
  let y = 680;
  for (const line of nameLines) {
    ctx.fillText(line, W / 2, y);
    y += lineHeight;
  }

  let reason;
  if (data.finished) {
    reason = `pour avoir terminé le jeu « ${data.gameName} »${data.durationText ? ` en ${data.durationText}` : ''}${podium ? ` et décroché la ${ordinal(data.rank)} place` : ''}.`;
  } else {
    reason = `pour sa participation au jeu « ${data.gameName} » : ${data.progress} étape${data.progress > 1 ? 's' : ''} sur ${data.total} trouvée${data.progress > 1 ? 's' : ''}.`;
  }
  ctx.fillStyle = '#222';
  ctx.font = '44px "Segoe UI",Arial,sans-serif';
  y += 30;
  for (const line of wrap(ctx, reason, W - 460)) {
    ctx.fillText(line, W / 2, y);
    y += 64;
  }

  ctx.fillStyle = '#888';
  ctx.font = '32px "Segoe UI",Arial,sans-serif';
  ctx.fillText(`${data.dateText} · SquirrelLab — www.squirrellab.fr`, W / 2, H - 150);
  return canvas;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export impossible'))), 'image/png');
  });
}
