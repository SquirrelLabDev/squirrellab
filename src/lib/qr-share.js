// Partage des résultats d'une équipe : liens e-mail / WhatsApp / SMS préremplis.
// Aucun contact n'est conservé : e-mails et numéros ne servent qu'à fabriquer le lien au moment du clic.
// Ces liens ne peuvent pas joindre de fichier : on partage donc l'adresse de la page de résultats,
// qui contient le tableau et le diplôme.

export function resultUrl(origin, game, code) {
  return `${origin}/qr/resultat/?g=${encodeURIComponent(game)}&c=${encodeURIComponent(code)}`;
}

export function splitRecipients(raw) {
  return String(raw || '').split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
}

const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

// Numéro au format international sans « + » (celui qu'attend wa.me). Les numéros français en 0X… sont convertis.
export function normalizePhone(raw) {
  const compact = String(raw || '').replace(/[^\d+]/g, '');
  let digits;
  if (compact.startsWith('+')) digits = compact.slice(1).replace(/\D/g, '');
  else if (compact.startsWith('00')) digits = compact.slice(2);
  else if (compact.startsWith('0') && compact.length === 10) digits = '33' + compact.slice(1);
  else digits = compact.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : '';
}

// { emails, phones, ignored } : ce qui est saisi sans être reconnu est signalé, pas deviné.
export function classifyRecipients(raw) {
  const out = { emails: [], phones: [], ignored: [] };
  for (const item of splitRecipients(raw)) {
    if (item.includes('@')) {
      if (EMAIL_RE.test(item)) out.emails.push(item);
      else out.ignored.push(item);
    } else {
      const phone = normalizePhone(item);
      if (phone) out.phones.push(phone);
      else out.ignored.push(item);
    }
  }
  return out;
}

const ordinal = (n) => (n === 1 ? '1re' : `${n}e`);

export function shareMessage({ teamName, gameName, rank, finished, durationText, progress, total, url }) {
  const outcome = finished
    ? `${ordinal(rank)} place${durationText ? ` en ${durationText}` : ''}`
    : `${progress} étape${progress > 1 ? 's' : ''} sur ${total} trouvée${progress > 1 ? 's' : ''}`;
  return (
    `Bonjour ! Voici les résultats de votre équipe « ${teamName} » au jeu « ${gameName} » : ${outcome}.\n` +
    `Le classement, le temps par étape et votre diplôme sont ici : ${url}`
  );
}

export function mailtoUrl(emails, subject, text) {
  return `mailto:${emails.join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}

// Sans numéro, wa.me ouvre WhatsApp pour choisir le contact (ou un groupe).
export function whatsappUrl(phone, text) {
  return `https://wa.me/${phone || ''}?text=${encodeURIComponent(text)}`;
}

// « ?& » : accepté à la fois par iOS (qui attend « & ») et par Android (qui attend « ? »).
export function smsUrl(phones, text) {
  return `sms:${phones.map((p) => '+' + p).join(',')}?&body=${encodeURIComponent(text)}`;
}
