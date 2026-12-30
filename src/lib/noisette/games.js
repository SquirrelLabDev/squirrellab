// Les moyens de découverte. Chaque jeu : mount(zone, anecdote, gagne).
import { el } from '../dom.js';
import { shuffle } from './calendar.js';

export const ICONS = { Animaux: '🐾', Histoire: '🏛️', Espace: '🪐', Inventions: '💡', Sciences: '🔬', Nature: '🌿', Culture: '🎨' };
const iconOf = (a) => ICONS[a.category] || '🌰';

function scratch(zone, anecdote, win) {
  const canvas = el('canvas', { class: 'scratch-cover', width: 320, height: 200, 'aria-label': 'Surface à gratter' });
  zone.append(
    el('p', { class: 'hint' }, 'Grattez la surface avec le doigt ou la souris.'),
    el('div', { class: 'scratch' }, el('div', { class: 'scratch-under' }, el('span', { class: 'big' }, iconOf(anecdote)), el('strong', {}, anecdote.title)), canvas),
  );
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 320, 200);
  grad.addColorStop(0, '#b8a491');
  grad.addColorStop(0.5, '#e6d8c8');
  grad.addColorStop(1, '#8d7767');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 320, 200);
  ctx.fillStyle = '#4a332a';
  ctx.font = 'bold 26px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('🌰 Grattez ici 🌰', 160, 108);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';

  // Surface découverte mesurée sur une grille de 16 x 10 cases traversées.
  const cleared = new Set();
  let last = null;
  let done = false;
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) * 320) / r.width, ((e.clientY - r.top) * 200) / r.height];
  };
  const stroke = (from, to) => {
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(to[0] + 0.01, to[1]);
    ctx.stroke();
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 10) || 1;
    for (let i = 0; i <= steps; i++) {
      const x = from[0] + ((to[0] - from[0]) * i) / steps;
      const y = from[1] + ((to[1] - from[1]) * i) / steps;
      if (x >= 0 && x < 320 && y >= 0 && y < 200) cleared.add(`${Math.floor(x / 20)}:${Math.floor(y / 20)}`);
    }
    if (!done && cleared.size > 80) {
      done = true;
      canvas.classList.add('gone');
      setTimeout(win, 700);
    }
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = point(e);
    stroke(last, last);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) return;
    const p = point(e);
    stroke(last, p);
    last = p;
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => (last = null));
}

function puzzleImage(anecdote) {
  const c = el('canvas', { width: 300, height: 300 });
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 300, 300);
  grad.addColorStop(0, '#e07840');
  grad.addColorStop(1, '#4a2a1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 300, 300);
  ctx.strokeStyle = 'rgba(245,230,213,0.35)';
  ctx.lineWidth = 10;
  for (let r = 40; r < 260; r += 45) {
    ctx.beginPath();
    ctx.arc(30, 270, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.font = '170px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(iconOf(anecdote), 150, 160);
  return c.toDataURL();
}

function puzzle(zone, anecdote, win) {
  const url = puzzleImage(anecdote);
  let order;
  do order = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  while (order.some((v, i) => v === i && i % 2 === 0));
  let selected = null;
  let done = false;
  const grid = el('div', { class: 'puzzle' });
  const draw = () => {
    grid.replaceChildren(
      ...order.map((piece, i) => {
        const tile = el('button', { type: 'button', class: `tile${selected === i ? ' selected' : ''}`, 'data-piece': piece, 'aria-label': `Pièce ${piece + 1} en position ${i + 1}` }, el('span', {}, piece + 1));
        tile.style.backgroundImage = `url(${url})`;
        tile.style.backgroundPosition = `${(piece % 3) * 50}% ${Math.floor(piece / 3) * 50}%`;
        tile.addEventListener('click', () => {
          if (done) return;
          if (selected === null) selected = i;
          else {
            [order[selected], order[i]] = [order[i], order[selected]];
            selected = null;
          }
          draw();
          if (order.every((v, k) => v === k)) {
            done = true;
            setTimeout(win, 600);
          }
        });
        return tile;
      }),
    );
  };
  draw();
  zone.append(el('p', { class: 'hint' }, 'Touchez deux pièces pour les échanger et reconstituer l’image (1 à 9).'), grid);
}

function crack(zone, anecdote, win) {
  const goal = 12;
  let hits = 0;
  const bar = el('progress', { max: goal, value: 0 });
  const nut = el('button', { type: 'button', class: 'nut', 'aria-label': 'Taper sur la noisette' }, '🌰');
  nut.addEventListener('click', () => {
    if (hits >= goal) return;
    hits++;
    bar.value = hits;
    nut.classList.remove('shake');
    void nut.offsetWidth; // relance l'animation
    nut.classList.add('shake');
    if (hits === goal) {
      nut.textContent = '💥';
      setTimeout(win, 600);
    }
  });
  zone.append(el('p', { class: 'hint' }, 'Tapez sur la noisette jusqu’à la casser.'), nut, bar);
}

function memory(zone, anecdote, win) {
  const faces = [iconOf(anecdote), '🌰', '🍄', '🍁', '🐿️', '🦉'];
  const cards = shuffle([...faces, ...faces]);
  let open = [];
  let found = 0;
  const grid = el('div', { class: 'memory' });
  for (const face of cards) {
    const card = el('button', { type: 'button', class: 'mcard', 'data-face': face, 'aria-label': 'Carte cachée' }, '?');
    card.addEventListener('click', () => {
      if (open.length === 2 || open.includes(card) || card.disabled) return;
      card.textContent = face;
      card.setAttribute('aria-label', `Carte ${face}`);
      open.push(card);
      if (open.length < 2) return;
      const [a, b] = open;
      if (a.dataset.face === b.dataset.face) {
        a.disabled = b.disabled = true;
        open = [];
        if (++found === faces.length) setTimeout(win, 600);
      } else {
        setTimeout(() => {
          for (const c of open) {
            c.textContent = '?';
            c.setAttribute('aria-label', 'Carte cachée');
          }
          open = [];
        }, 800);
      }
    });
    grid.append(card);
  }
  zone.append(el('p', { class: 'hint' }, 'Retrouvez les six paires.'), grid);
}

export const GAMES = {
  gratter: { label: 'Carte à gratter', icon: '🪙', mount: scratch },
  puzzle: { label: 'Puzzle', icon: '🧩', mount: puzzle },
  noisette: { label: 'Casse-noisette', icon: '🌰', mount: crack },
  paires: { label: 'Jeu des paires', icon: '🃏', mount: memory },
};
