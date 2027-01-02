// Fine gold cracks that spread slowly behind each section, like veins in marble.
// Light runs along them, and they brighten near the pointer. Decorative only.

const GROW = 6.5, FADE = 3.5; // seconds
const random = (low, high) => low + Math.random() * (high - low);
const easeOut = value => 1 - (1 - value) ** 2.2;

// A crack is a list of short straight pieces. `at` is the distance from its root.
function makeCrack(width, height, slot, slots) {
  const pieces = [];
  let furthest = 0;
  const walk = (x, y, heading, length, weight, start, depth) => {
    let travelled = 0, angle = heading;
    while (travelled < length) {
      const step = random(9, 30) * (depth ? .8 : 1);
      // Sharp turns that always pull back to the original heading.
      angle += random(-.62, .62) + (heading - angle) * .34;
      const nextX = x + Math.cos(angle) * step, nextY = y + Math.sin(angle) * step;
      const taper = 1 - travelled / length;
      pieces.push({ x1: x, y1: y, x2: nextX, y2: nextY, at: start + travelled, size: step, weight: weight * (.3 + .7 * taper) });
      travelled += step;
      furthest = Math.max(furthest, start + travelled);
      x = nextX; y = nextY;
      if (x < -60 || x > width + 60 || y < -60 || y > height + 60) break;
      if (depth < 2 && taper > .15 && Math.random() < (depth ? .1 : .2)) {
        const side = Math.random() < .5 ? -1 : 1;
        walk(x, y, angle + side * random(.45, 1.15), length * taper * random(.22, .5), weight * .62, start + travelled, depth + 1);
      }
    }
  };
  // Roots sit on the left and right edges, spread down the section.
  const fromLeft = slot % 2 === 0;
  const y = height * (slot + random(.15, .85)) / slots;
  const reach = Math.min(Math.max(width * random(.5, .85), 300), 1150);
  walk(fromLeft ? -6 : width + 6, y, (fromLeft ? 0 : Math.PI) + random(-.55, .55), reach, 1.7, 0, 0);
  return { pieces, furthest, age: 0, hold: random(11, 18), glint: random(0, 4) };
}

// Cracks stay faint where there are words, so text is always easy to read.
const WORDS = 'h1, h2, h3, p, li, form, address, nav, figcaption';
function quieten(crack, field) {
  for (const piece of crack.pieces) {
    let nearest = Infinity;
    for (const box of field.words) {
      const dx = Math.max(box.left - piece.x1, 0, piece.x1 - box.right);
      const dy = Math.max(box.top - piece.y1, 0, piece.y1 - box.bottom);
      nearest = Math.min(nearest, Math.hypot(dx, dy));
    }
    piece.strength = .3 + .7 * Math.min(1, nearest / 40);
  }
  return crack;
}
const newCrack = (field, slot) => quieten(makeCrack(field.width, field.height, slot, field.slots), field);

export function addCracks(sections, { reduced = false, finePointer = false } = {}) {
  const fields = [];

  for (const section of sections) {
    const canvas = document.createElement('canvas');
    canvas.className = 'cracks';
    canvas.setAttribute('aria-hidden', 'true');
    section.prepend(canvas);
    fields.push({ section, canvas, context: canvas.getContext('2d'), cracks: [], width: 0, height: 0, visible: false, pointer: null, color: '' });
  }

  const readColours = () => fields.forEach(field => {
    const style = getComputedStyle(field.section);
    field.onDark = field.section.matches('.on-dark') || document.documentElement.dataset.theme === 'dark';
    field.color = style.getPropertyValue(field.onDark ? '--gold' : '--accent').trim();
    field.shine = field.onDark ? '#fff1d2' : '#c08a35';
  });

  const size = field => {
    const width = field.section.clientWidth, height = field.section.clientHeight;
    // Small height changes, such as a form error appearing, keep the same cracks.
    if (width === field.width && Math.abs(height - field.height) < 90) return false;
    Object.assign(field, { width, height });
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    field.canvas.width = Math.round(width * ratio);
    field.canvas.height = Math.round(height * ratio);
    field.canvas.style.width = `${width}px`;
    field.canvas.style.height = `${height}px`;
    field.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    field.context.lineCap = 'round';
    const frame = field.section.getBoundingClientRect();
    field.words = [...field.section.querySelectorAll(WORDS)].map(element => {
      const box = element.getBoundingClientRect();
      return { left: box.left - frame.left, right: box.right - frame.left, top: box.top - frame.top, bottom: box.bottom - frame.top };
    });
    field.slots = Math.min(5, Math.max(2, Math.round(height / 330)));
    field.cracks = Array.from({ length: field.slots }, (_, slot) => {
      const crack = newCrack(field, slot);
      crack.age = reduced ? GROW : -slot * 1.1;
      return crack;
    });
    return true;
  };

  const draw = (field, onScreenOnly = false) => {
    const { context, width, height, pointer } = field;
    // While moving, only the part of the section that can be seen is redrawn.
    let top = 0, bottom = height;
    if (onScreenOnly) {
      const offset = field.section.getBoundingClientRect().top;
      top = Math.max(0, -offset - 80);
      bottom = Math.min(height, innerHeight - offset + 80);
    }
    context.clearRect(0, top, width, bottom - top);
    const base = (field.onDark ? .36 : .34) * (width < 700 ? .72 : 1);
    const stroke = (groups, colour) => {
      context.strokeStyle = colour;
      for (const { path, alpha, weight } of groups.values()) {
        context.globalAlpha = alpha;
        context.lineWidth = weight;
        context.stroke(path);
      }
    };
    // Lines of about the same weight and strength are drawn together.
    const add = (groups, alpha, weight, piece, x2, y2) => {
      const a = Math.ceil(alpha * 32), w = Math.ceil(weight * 4), key = a * 100 + w;
      let group = groups.get(key);
      if (!group) groups.set(key, group = { path: new Path2D(), alpha: a / 32, weight: w / 4 });
      group.path.moveTo(piece.x1, piece.y1);
      group.path.lineTo(x2, y2);
    };
    const lines = new Map(), lights = new Map();
    for (const crack of field.cracks) {
      if (crack.age <= 0) continue;
      const tip = easeOut(Math.min(1, crack.age / GROW)) * crack.furthest;
      const leaving = crack.age - GROW - crack.hold;
      const presence = leaving > 0 ? Math.max(0, 1 - leaving / FADE) : 1;
      // Light travels from the root to the tips, then rests before the next pass.
      const light = ((crack.age + crack.glint) % 6.5) / 4.2 * (crack.furthest + 260) - 130;
      for (const piece of crack.pieces) {
        if (piece.at > tip || piece.y1 < top - 30 || piece.y1 > bottom + 30) continue;
        const part = Math.min(1, (tip - piece.at) / piece.size);
        const x2 = piece.x1 + (piece.x2 - piece.x1) * part, y2 = piece.y1 + (piece.y2 - piece.y1) * part;
        let glow = reduced ? 0 : Math.max(0, 1 - Math.abs(piece.at - light) / 120);
        if (tip < crack.furthest) glow = Math.max(glow, 1 - (tip - piece.at) / 70);
        if (pointer) glow = Math.max(glow, .9 * (1 - Math.hypot(piece.x1 - pointer.x, piece.y1 - pointer.y) / 190));
        add(lines, base * presence * piece.strength, piece.weight, piece, x2, y2);
        if (glow > .05) add(lights, glow * .62 * presence * piece.strength, piece.weight + glow * .5, piece, x2, y2);
      }
    }
    stroke(lines, field.color);
    stroke(lights, field.shine);
    context.globalAlpha = 1;
  };

  readColours();
  const resizer = new ResizeObserver(entries => entries.forEach(({ target }) => {
    const field = fields.find(item => item.section === target);
    if (size(field)) draw(field);
  }));
  fields.forEach(field => resizer.observe(field.section));
  new MutationObserver(() => { readColours(); fields.forEach(draw); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  if (reduced) return;

  // Only the sections on screen are drawn, at 30 frames a second.
  let frame = 0, last = 0;
  const tick = now => {
    frame = requestAnimationFrame(tick);
    if (now - last < 32) return;
    const passed = Math.min(.1, (now - last) / 1000);
    last = now;
    for (const field of fields) {
      if (!field.visible) continue;
      field.cracks.forEach((crack, slot) => {
        crack.age += passed;
        if (crack.age > GROW + crack.hold + FADE) field.cracks[slot] = newCrack(field, slot);
      });
      draw(field, true);
    }
  };
  const sync = () => {
    const active = !document.hidden && fields.some(field => field.visible);
    if (active && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    if (!active && frame) { cancelAnimationFrame(frame); frame = 0; }
  };
  const watcher = new IntersectionObserver(entries => {
    entries.forEach(entry => { fields.find(field => field.section === entry.target).visible = entry.isIntersecting; });
    sync();
  });
  fields.forEach(field => watcher.observe(field.section));
  document.addEventListener('visibilitychange', sync);

  if (finePointer) for (const field of fields) {
    field.section.addEventListener('pointermove', event => {
      const box = field.section.getBoundingClientRect();
      field.pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    }, { passive: true });
    field.section.addEventListener('pointerleave', () => { field.pointer = null; });
  }
}
