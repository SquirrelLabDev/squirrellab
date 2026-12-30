import { el, clear, slugify } from '../dom.js';
import { buildCalendar, dailyPick, dayKey, isUnlocked, unlockDate, MAX_PER_DAY, MAX_DAYS } from './calendar.js';
import { GAMES, ICONS } from './games.js';

const KEY = 'noisette.v1';

export function start(root, stock) {
  const state = { custom: [], found: [], calendar: null, ...load() };
  let view = 'today';
  let timer = null;

  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      return {};
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      alert('Impossible d’enregistrer : stockage du navigateur indisponible ou plein.');
    }
  }
  const all = () => [...state.custom, ...stock];
  const isFound = (a) => state.found.includes(a.id);

  const body = el('div', { id: 'view' });
  const tabs = [['today', 'Aujourd’hui'], ['calendar', 'Mon calendrier'], ['stock', 'Le stock']].map(([id, label]) =>
    el('button', { type: 'button', 'data-tab': id, onclick: () => go(id) }, label),
  );
  root.append(el('nav', { class: 'tabs' }, tabs), body);

  function go(next) {
    view = next;
    render();
  }
  function render() {
    clearTimeout(timer);
    for (const t of tabs) t.setAttribute('aria-current', String(t.dataset.tab === view));
    clear(body);
    ({ today, calendar, stock: stockView })[view]();
    window.scrollTo(0, 0);
  }

  function reveal(a) {
    const url = /^https?:\/\//i.test(a.source || '') ? a.source : null;
    return el('article', { class: 'reveal' },
      el('div', { class: 'cat' }, `${ICONS[a.category] || '🌰'} ${a.category}`),
      el('p', { class: 'teaser' }, a.teaser),
      el('h2', {}, a.title),
      a.text && el('p', {}, a.text),
      url ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, `Source : ${a.sourceName || new URL(url).hostname} ↗`) : el('small', {}, 'Sans source indiquée'),
    );
  }

  // Écran de jeu, puis révélation.
  function play(anecdote, gameId, back, onFound) {
    clearTimeout(timer);
    clear(body);
    const game = GAMES[gameId] || GAMES.gratter;
    const zone = el('div', { class: 'zone' });
    let finished = false;
    const win = () => {
      // Le joueur a pu changer d'écran pendant le court délai de fin de jeu.
      if (finished || !zone.isConnected) return;
      finished = true;
      if (!isFound(anecdote)) state.found.push(anecdote.id);
      onFound?.();
      save();
      clear(body).append(reveal(anecdote), el('button', { type: 'button', class: 'btn', onclick: back }, 'Continuer'));
    };
    body.append(
      el('button', { type: 'button', class: 'link', onclick: back }, '← Retour'),
      el('h2', {}, anecdote.teaser),
      zone,
      el('button', { type: 'button', class: 'link skip', onclick: win }, 'Passer le jeu'),
    );
    game.mount(zone, anecdote, win);
  }

  function today() {
    const { anecdote, game } = dailyPick(stock, Object.keys(GAMES));
    body.append(el('h2', {}, 'La noisette du jour'));
    if (isFound(anecdote)) body.append(reveal(anecdote), el('p', { class: 'hint' }, 'Revenez demain pour la suivante.'));
    else {
      body.append(
        el('div', { class: 'box' },
          el('p', { class: 'teaser' }, anecdote.teaser),
          el('button', { type: 'button', class: 'btn', onclick: () => play(anecdote, game, () => go('today')) }, `${GAMES[game].icon} Découvrir : ${GAMES[game].label}`),
        ),
      );
    }
    body.append(
      el('h3', {}, 'Essayer un jeu'),
      el('div', { class: 'row' }, Object.entries(GAMES).map(([id, g]) =>
        el('button', { type: 'button', class: 'btn ghost', 'data-try': id, onclick: () => {
          const pool = stock.filter((a) => !isFound(a) && a.id !== anecdote.id);
          const a = (pool.length ? pool : stock)[Math.floor(Math.random() * (pool.length || stock.length))];
          play(a, id, () => go('today'));
        } }, `${g.icon} ${g.label}`),
      )),
    );
  }

  function calendar() {
    if (!state.calendar) return setup();
    const cal = state.calendar;
    const now = new Date();
    const foundCount = cal.slots.filter((s) => s.found).length;
    body.append(el('h2', {}, 'Mon calendrier'), el('p', { class: 'hint' }, `${foundCount} / ${cal.slots.length} noisettes découvertes · ${cal.perDay} par jour pendant ${cal.days} jour${cal.days > 1 ? 's' : ''}`));

    const next = cal.slots.find((s) => !isUnlocked(cal, s, now));
    if (next) {
      const when = unlockDate(cal, next);
      body.append(el('p', { class: 'hint' }, `Prochaine : ${when.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${when.getHours()} h.`));
      // Rafraîchit l'écran au moment de l'ouverture (plafonné à une heure).
      timer = setTimeout(render, Math.min(when - now + 500, 3600000));
    }

    const days = el('ol', { class: 'days' });
    for (let d = 0; d < cal.days; d++) {
      const slots = cal.slots.filter((s) => s.day === d);
      const date = unlockDate(cal, slots[0]);
      days.append(el('li', { class: dayKey(date) === dayKey(now) ? 'current' : '' },
        el('span', { class: 'date' }, `Jour ${d + 1} · ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`),
        el('div', { class: 'row' }, slots.map((s) => {
          const open = isUnlocked(cal, s, now);
          const icon = s.found ? '✅' : open ? GAMES[s.game].icon : '🔒';
          return el('button', {
            type: 'button',
            class: `slot${s.found ? ' found' : open ? ' open' : ''}`,
            disabled: !open && !s.found,
            title: s.found ? s.anecdote.title : open ? GAMES[s.game].label : `Ouvre à ${s.hour} h`,
            'aria-label': s.found ? s.anecdote.title : open ? `À découvrir : ${GAMES[s.game].label}` : 'Verrouillée',
            onclick: () => {
              if (s.found) clear(body).append(reveal(s.anecdote), el('button', { type: 'button', class: 'btn', onclick: () => go('calendar') }, 'Retour au calendrier'));
              else play(s.anecdote, s.game, () => go('calendar'), () => (s.found = true));
            },
          }, icon);
        })),
      ));
    }
    body.append(days, el('button', { type: 'button', class: 'link danger', onclick: () => {
      if (!confirm('Abandonner ce calendrier et en créer un nouveau ?')) return;
      state.calendar = null;
      save();
      render();
    } }, 'Nouveau calendrier'));
  }

  function setup() {
    const perDay = el('input', { type: 'number', name: 'perDay', min: 1, max: MAX_PER_DAY, value: 1, required: true });
    const days = el('input', { type: 'number', name: 'days', min: 1, max: MAX_DAYS, value: 7, required: true });
    const games = Object.entries(GAMES).map(([id, g]) => el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'game', value: id, checked: true }), `${g.icon} ${g.label}`));
    const boxes = all().map((a) => el('input', { type: 'checkbox', name: 'anecdote', value: a.id, checked: true }));
    const count = el('p', { class: 'hint', 'aria-live': 'polite' });
    const error = el('p', { class: 'error', role: 'alert' });
    const update = () => {
      const n = boxes.filter((b) => b.checked).length;
      count.textContent = `${n} anecdote${n > 1 ? 's' : ''} sélectionnée${n > 1 ? 's' : ''} · ${(+perDay.value || 0) * (+days.value || 0)} nécessaire(s)`;
      error.textContent = '';
    };
    const checkAll = (value) => () => {
      boxes.forEach((b) => (b.checked = value));
      update();
    };
    const form = el('form', { class: 'box', oninput: update },
      el('div', { class: 'row' }, el('label', {}, 'Noisettes par jour', perDay), el('label', {}, 'Durée (jours)', days)),
      el('fieldset', {}, el('legend', {}, 'Moyens de découverte (tirés au hasard)'), games),
      el('fieldset', {}, el('legend', {}, 'Anecdotes'),
        el('div', { class: 'row' }, el('button', { type: 'button', class: 'link', onclick: checkAll(true) }, 'Tout cocher'), el('button', { type: 'button', class: 'link', onclick: checkAll(false) }, 'Tout décocher'), el('button', { type: 'button', class: 'link', onclick: () => go('stock') }, '+ Créer une anecdote')),
        el('div', { class: 'list' }, all().map((a, i) => el('label', { class: 'check' }, boxes[i], `${ICONS[a.category] || '🌰'} ${a.teaser}`, isFound(a) && el('em', {}, ' (déjà vue)')))),
      ),
      count,
      error,
      el('button', { type: 'submit', class: 'btn' }, 'Lancer le jeu'),
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ids = new Set(boxes.filter((b) => b.checked).map((b) => b.value));
      try {
        state.calendar = buildCalendar({
          anecdotes: all().filter((a) => ids.has(a.id)),
          games: [...form.querySelectorAll('input[name=game]:checked')].map((i) => i.value),
          perDay: Number(perDay.value),
          days: Number(days.value),
        });
        save();
        render();
      } catch (err) {
        error.textContent = err.message;
      }
    });
    update();
    body.append(el('h2', {}, 'Créer mon calendrier'), form);
  }

  function stockView(editing = null) {
    clear(body);
    const field = (label, name, props = {}, tag = 'input') => {
      const input = el(tag, { name, ...props });
      input.value = editing?.[name] || '';
      return el('label', {}, label, input);
    };
    const form = el('form', { class: 'box' },
      el('h3', {}, editing ? 'Modifier mon anecdote' : 'Créer une anecdote'),
      field('Accroche (la question posée avant le jeu)', 'teaser', { required: true, maxlength: 160 }),
      field('Révélation', 'title', { required: true, maxlength: 160 }),
      field('Explication (facultatif)', 'text', { rows: 3, maxlength: 600 }, 'textarea'),
      field('Lien vers la source (facultatif)', 'source', { type: 'url', maxlength: 500 }),
      el('div', { class: 'row' }, el('button', { type: 'submit', class: 'btn' }, editing ? 'Enregistrer' : 'Ajouter au stock'), editing && el('button', { type: 'button', class: 'link', onclick: () => stockView() }, 'Annuler')),
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
      if (!data.teaser || !data.title) return;
      if (editing) Object.assign(editing, data);
      else state.custom.unshift({ id: `perso-${slugify(data.title)}-${Date.now().toString(36)}`, category: 'Mes anecdotes', ...data });
      save();
      stockView();
    });

    const mine = state.custom.map((a) => el('li', {},
      el('span', {}, el('strong', {}, a.teaser), el('br'), a.title),
      el('span', { class: 'row' },
        el('button', { type: 'button', class: 'link', onclick: () => stockView(a) }, 'Modifier'),
        el('button', { type: 'button', class: 'link danger', onclick: () => {
          if (!confirm(`Supprimer « ${a.teaser} » ?`)) return;
          state.custom = state.custom.filter((c) => c !== a);
          save();
          stockView();
        } }, 'Supprimer'),
      ),
    ));
    // Pas de divulgâchage : la révélation n'apparaît qu'une fois gagnée.
    const builtin = stock.map((a) => el('li', {}, el('span', {}, `${ICONS[a.category] || '🌰'} ${a.teaser}`, isFound(a) && el('span', {}, el('br'), el('strong', {}, a.title), ' · ', el('a', { href: a.source, target: '_blank', rel: 'noopener noreferrer' }, 'source'))), el('span', {}, isFound(a) ? '✅' : '🔒')));

    body.append(
      form,
      el('h3', {}, `Mes anecdotes (${state.custom.length})`),
      mine.length ? el('ul', { class: 'stock' }, mine) : el('p', { class: 'hint' }, 'Aucune pour l’instant. Elles restent enregistrées sur cet appareil.'),
      el('h3', {}, `Anecdotes documentées (${stock.length})`),
      el('ul', { class: 'stock' }, builtin),
    );
  }

  render();
}
