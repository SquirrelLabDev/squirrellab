// Logique pure du calendrier (sans DOM), testable avec node.

export const MAX_PER_DAY = 6;
export const MAX_DAYS = 365;

export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Heures d'ouverture : une seule noisette dès minuit, sinon réparties de 8 h à 20 h. */
export function slotHours(perDay) {
  if (perDay <= 1) return [0];
  return Array.from({ length: perDay }, (_, i) => 8 + Math.floor((i * 12) / (perDay - 1)));
}

export function dayKey(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/**
 * Construit un calendrier : anecdotes tirées au sort sans répétition,
 * chacune associée à un des jeux choisis (tous utilisés à parts égales).
 */
export function buildCalendar({ anecdotes, games, perDay, days, start = dayKey(), random = Math.random }) {
  if (!Number.isInteger(perDay) || perDay < 1 || perDay > MAX_PER_DAY) throw new Error(`Fréquence : de 1 à ${MAX_PER_DAY} par jour.`);
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) throw new Error(`Durée : de 1 à ${MAX_DAYS} jours.`);
  if (!games.length) throw new Error('Choisissez au moins un moyen de découverte.');
  const total = perDay * days;
  if (anecdotes.length < total) {
    const missing = total - anecdotes.length;
    throw new Error(`Il manque ${missing} anecdote${missing > 1 ? 's' : ''} : ${total} nécessaires, ${anecdotes.length} sélectionnée${anecdotes.length > 1 ? 's' : ''}.`);
  }
  const picked = shuffle(anecdotes, random).slice(0, total);
  const bag = shuffle(picked.map((_, i) => games[i % games.length]), random);
  const hours = slotHours(perDay);
  return {
    start,
    perDay,
    days,
    // Copie de l'anecdote : la modifier ou la supprimer ensuite ne casse pas la partie en cours.
    slots: picked.map((a, i) => ({
      day: Math.floor(i / perDay),
      hour: hours[i % perDay],
      game: bag[i],
      anecdote: { ...a },
      found: false,
    })),
  };
}

export function unlockDate(calendar, slot) {
  const [y, m, d] = calendar.start.split('-').map(Number);
  return new Date(y, m - 1, d + slot.day, slot.hour);
}

export const isUnlocked = (calendar, slot, now = new Date()) => unlockDate(calendar, slot) <= now;

/** Anecdote du jour : la même pour tous à une date donnée, et le stock défile en entier avant de revenir. */
export function dailyPick(anecdotes, games, date = new Date()) {
  const n = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return { anecdote: anecdotes[n % anecdotes.length], game: games[n % games.length] };
}
