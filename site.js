import { animate, inView, scroll, press, stagger } from '/vendor/motion.min.js';
import { addCracks } from '/cracks.js';

const root = document.documentElement;
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const EASE = [0.16, 1, 0.3, 1];
const store = (area, key, value) => { try { area().setItem(key, value); } catch { /* Storage may be blocked. */ } };

/* ---------- Entrance: shown once per tab, skippable ---------- */
const introDone = new Promise(resolve => {
  const intro = $('.intro');
  if (!intro || !root.classList.contains('show-intro')) { intro?.remove(); resolve(); return; }
  let leaving = false;
  const art = animate('.intro-art', { scale: [1.1, 1] }, { duration: 3.4, ease: 'easeOut' });
  animate('.intro-mark', { clipPath: ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'], y: [24, 0] }, { duration: 1.3, delay: .2, ease: EASE });
  const leave = async () => {
    if (leaving) return;
    leaving = true;
    clearTimeout(timer);
    store(() => sessionStorage, 'losen-intro-seen', '1');
    resolve();
    await animate(intro, { opacity: 0 }, { duration: .7, ease: 'easeOut' });
    art.stop();
    intro.remove();
    root.classList.remove('show-intro');
  };
  const timer = setTimeout(leave, 2700);
  intro.addEventListener('click', leave);
  addEventListener('keydown', leave, { once: true });
});

/* ---------- Theme ---------- */
const themeButton = $('.theme-toggle');
const paintTheme = () => {
  const dark = root.dataset.theme === 'dark';
  themeButton?.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#111613' : '#f8f7f4';
};
paintTheme();
themeButton?.addEventListener('click', () => {
  const apply = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store(() => localStorage, 'losen-theme', root.dataset.theme);
    paintTheme();
  };
  if (reduced || !document.startViewTransition) { apply(); return; }
  const box = themeButton.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)', pseudoElement: '::view-transition-new(root)' },
  )).catch(() => {});
});

/* ---------- Header ---------- */
const header = $('.site-header');
let lastY = scrollY, ticking = false;
const paintHeader = () => {
  ticking = false;
  const y = Math.max(0, scrollY);
  const hero = $('.hero');
  header.classList.toggle('is-solid', y > (hero ? hero.offsetHeight - 90 : 20));
  if (y < 90 || y < lastY - 6) header.classList.remove('is-hidden');
  else if (y > lastY + 6) header.classList.add('is-hidden');
  if (Math.abs(y - lastY) > 6) lastY = y;
};
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(paintHeader); } }, { passive: true });
addEventListener('resize', paintHeader, { passive: true });
paintHeader();
scroll(progress => { $('.read-progress').style.transform = `scaleX(${progress})`; });

/* ---------- Mobile menu ---------- */
const menuButton = $('.menu-toggle');
const menu = $('.mobile-nav');
const behindMenu = $$('main, footer, .floating-whatsapp');
async function setMenu(open, restoreFocus = false) {
  if ((menuButton.getAttribute('aria-expanded') === 'true') === open) return;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  root.classList.toggle('menu-open', open);
  behindMenu.forEach(element => { element.inert = open; });
  header.classList.remove('is-hidden');
  if (open) {
    menu.hidden = false;
    if (!reduced) {
      animate(menu, { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0% 0)'] }, { duration: .55, ease: EASE });
      animate([...menu.children], { opacity: [0, 1], y: [26, 0] }, { duration: .5, delay: stagger(.05, { startDelay: .12 }), ease: EASE });
    }
  } else {
    if (!reduced) await animate(menu, { clipPath: 'inset(0 0 100% 0)' }, { duration: .3, ease: 'easeIn' });
    if (menuButton.getAttribute('aria-expanded') === 'false') menu.hidden = true;
    if (restoreFocus) menuButton.focus();
  }
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
addEventListener('keydown', event => { if (event.key === 'Escape') setMenu(false, true); });
matchMedia('(min-width: 961px)').addEventListener('change', event => { if (event.matches) setMenu(false); });

/* ---------- Hero: three slides ---------- */
const hero = $('.hero');
if (hero) {
  const SLIDE_SECONDS = 7, FILM_SECONDS = 14;
  const slides = $$('.hero-slide', hero);
  const tabs = $$('.hero-tab', hero);
  const pauseButton = $('.hero-pause', hero);
  const announcer = $('.hero-status', hero);
  const film = $('video', hero);
  let current = 0, clock = null, layer = 1;
  let userPaused = reduced, hovering = false, onScreen = true;
  let started = false;

  const shouldRun = () => started && !userPaused && !hovering && onScreen && !document.hidden;
  const syncClock = () => { if (clock) shouldRun() ? clock.play() : clock.pause(); };
  const syncFilm = () => {
    if (!film) return;
    if (slides[current].contains(film) && !userPaused && onScreen && !document.hidden) film.play().catch(() => {});
    else film.pause();
  };
  function startClock() {
    clock?.cancel();
    tabs.forEach((tab, index) => { $('b', tab).style.transform = `scaleX(${index < current || (reduced && index === current) ? 1 : 0})`; });
    if (reduced) return;
    const mine = animate($('b', tabs[current]), { scaleX: [0, 1] }, { duration: slides[current].contains(film) ? FILM_SECONDS : SLIDE_SECONDS, ease: 'linear' });
    clock = mine;
    mine.finished.then(() => { if (clock === mine && shouldRun()) show(current + 1); }).catch(() => {});
    syncClock();
  }
  function revealCopy(slide, delay = 0) {
    if (reduced) return;
    animate($$('.line > span', slide), { y: ['112%', '0%'] }, { duration: .95, delay: stagger(.09, { startDelay: delay }), ease: EASE });
    animate($('.hero-copy p', slide), { opacity: [0, 1], y: [18, 0] }, { duration: .7, delay: delay + .3, ease: EASE });
  }
  function show(next, { announce = false, direction = 1 } = {}) {
    next = (next + slides.length) % slides.length;
    if (next === current) return;
    const leaving = slides[current], entering = slides[next];
    current = next;
    slides.forEach((slide, index) => { slide.inert = index !== next; });
    tabs.forEach((tab, index) => tab.setAttribute('aria-pressed', String(index === next)));
    entering.style.zIndex = String(++layer);
    entering.classList.add('is-active');
    const settle = () => slides.forEach((slide, index) => { if (index !== current) slide.classList.remove('is-active'); });
    if (reduced) settle();
    else {
      // The new picture is drawn across the old one, easing out of a slight zoom.
      animate(entering, { clipPath: [direction > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', 'inset(0 0 0 0%)'] }, { duration: 1.1, ease: EASE })
        .finished.then(() => { if (slides[current] === entering) settle(); }).catch(() => {});
      animate($('.hero-zoom', entering), { scale: [1.14, 1] }, { duration: 2.2, ease: EASE });
      animate($('.hero-zoom', leaving), { scale: [1, 1.05] }, { duration: 1.1, ease: EASE });
      revealCopy(entering, .25);
    }
    if (announce) announcer.textContent = `Slide ${next + 1} of ${slides.length}: ${$('h1, h2', entering).textContent.replace(/\s+/g, ' ').trim()}`;
    startClock();
    syncFilm();
  }
  const go = step => show(current + step, { announce: true, direction: step });
  tabs.forEach((tab, index) => tab.addEventListener('click', () => show(index, { announce: true, direction: index >= current ? 1 : -1 })));
  $('.hero-prev', hero).addEventListener('click', () => go(-1));
  $('.hero-next', hero).addEventListener('click', () => go(1));
  const paintPause = () => {
    hero.classList.toggle('is-paused', userPaused);
    pauseButton.setAttribute('aria-label', userPaused ? 'Play slideshow' : 'Pause slideshow');
  };
  pauseButton.addEventListener('click', () => { userPaused = !userPaused; paintPause(); syncClock(); syncFilm(); });
  if (reduced) pauseButton.hidden = true;
  paintPause();

  $('.hero-controls', hero).addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') go(1);
    if (event.key === 'ArrowLeft') go(-1);
  });
  // Hold the slide while someone is using the controls, not merely resting over the picture.
  const foot = $('.hero-foot', hero);
  if (finePointer) {
    foot.addEventListener('pointerenter', () => { hovering = true; syncClock(); });
    foot.addEventListener('pointerleave', () => { hovering = false; syncClock(); });
  }
  let touch = null;
  hero.addEventListener('touchstart', event => { touch = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null; }, { passive: true });
  hero.addEventListener('touchend', event => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.x, dy = event.changedTouches[0].clientY - touch.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
    touch = null;
  }, { passive: true });
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; root.classList.toggle('hero-in-view', entry.intersectionRatio > .5); syncClock(); syncFilm(); }, { threshold: [.2, .5] }).observe(hero);
  document.addEventListener('visibilitychange', () => { syncClock(); syncFilm(); });

  slides.forEach((slide, index) => { slide.inert = index !== 0; });
  if (!reduced) {
    $$('.line > span', slides[0]).forEach(line => { line.style.transform = 'translateY(112%)'; });
    const stage = $('.hero-stage', hero);
    scroll((_, info) => { if (info.y.current <= innerHeight) stage.style.transform = `translateY(${info.y.current * .14}px)`; });
  }
  introDone.then(() => {
    started = true;
    startClock();
    revealCopy(slides[0], .1);
    if (!reduced) {
      animate($('.hero-zoom', slides[0]), { scale: [1.1, 1] }, { duration: 2.4, ease: EASE });
      animate([...$('.hero-actions').children, $('.hero-controls')], { opacity: [0, 1], y: [18, 0] }, { duration: .7, delay: stagger(.08, { startDelay: .5 }), ease: EASE });
    }
  });
}

/* ---------- Scroll moments. Content is visible without this script. ---------- */
if (!reduced) {
  const below = element => element.getBoundingClientRect().top > innerHeight * .9;
  const pending = new Set();
  const prepare = (element, hidden, play, watch = element) => {
    if (!below(element)) return;
    Object.assign(element.style, hidden);
    pending.add(element);
    inView(watch, () => { pending.delete(element); play(); }, { margin: '0px 0px -12% 0px' });
  };
  // Portraits open like a shutter; ruled lists arrive as lists.
  $$('.partner-image, .profile-portrait').forEach(frame => prepare(frame, { clipPath: 'inset(100% 0 0 0)' }, () => {
    animate(frame, { clipPath: ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'] }, { duration: 1.1, ease: EASE });
    animate($('img', frame), { scale: [1.18, 1] }, { duration: 1.5, ease: EASE }).finished.then(() => { $('img', frame).style.transform = ''; });
  }, frame.parentElement)); // A clipped frame may never intersect, so its card is watched instead.
  $$('.practice-row, .steps li').forEach(row => prepare(row, { opacity: '0' }, () =>
    animate(row, { opacity: [0, 1], y: [30, 0] }, { duration: .75, ease: EASE }).finished.then(() => { row.style.transform = ''; })));
  const showAll = () => pending.forEach(element => { element.style.opacity = ''; element.style.clipPath = ''; });
  addEventListener('beforeprint', showAll);

  $$('[data-count]').forEach(element => inView(element, () => {
    const target = Number(element.dataset.count);
    animate(0, target, { duration: 1, ease: 'easeOut', onUpdate: value => { element.textContent = Math.round(value); } });
  }));
}

/* ---------- Touch and pointer feedback ---------- */
if (!reduced) {
  press('.button, .icon-button, .floating-whatsapp', element => {
    animate(element, { scale: .95 }, { type: 'spring', stiffness: 700, damping: 32 });
    return () => animate(element, { scale: 1 }, { type: 'spring', stiffness: 420, damping: 22 });
  });
  // Main actions lean slightly toward a mouse pointer.
  if (finePointer) $$('.hero-actions .button, .cta .button, .floating-whatsapp').forEach(element => {
    element.addEventListener('pointermove', event => {
      const box = element.getBoundingClientRect();
      animate(element, { x: (event.clientX - box.left - box.width / 2) * .12, y: (event.clientY - box.top - box.height / 2) * .18 }, { duration: .3, ease: 'easeOut' });
    });
    element.addEventListener('pointerleave', () => animate(element, { x: 0, y: 0 }, { type: 'spring', stiffness: 260, damping: 18 }));
  });
}

/* ---------- Current section in the navigation ---------- */
const sectionLinks = new Map($$('.desktop-nav a[href^="/#"]').map(link => [link.getAttribute('href').slice(2), link]));
const sections = [...sectionLinks.keys()].map(id => document.getElementById(id)).filter(Boolean);
if (sections.length) {
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => isIntersecting ? visible.add(target.id) : visible.delete(target.id));
    sectionLinks.forEach((link, id) => visible.has(id) ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current'));
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(section => observer.observe(section));
}

/* ---------- Enquiry: opens a pre-addressed Gmail message, stores nothing ---------- */
const form = $('#contactForm');
if (form) {
  const messages = { name: 'Enter your name.', reply: 'Enter an email address or phone number so we can reply.', message: 'Tell us briefly what you need help with.' };
  const check = field => {
    const text = field.value.trim() ? '' : messages[field.name];
    document.getElementById(field.id + '-error').textContent = text;
    text ? field.setAttribute('aria-invalid', 'true') : field.removeAttribute('aria-invalid');
    return !text;
  };
  const fields = $$('input, textarea', form);
  form.noValidate = true;
  fields.forEach(field => field.addEventListener('input', () => { if (field.hasAttribute('aria-invalid')) check(field); }));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const invalid = fields.filter(field => !check(field));
    if (invalid.length) {
      invalid[0].focus();
      if (!reduced) animate(invalid.map(field => field.parentElement), { x: [0, -7, 6, -3, 0] }, { duration: .35 });
      return;
    }
    const data = new FormData(form);
    const body = ['Hello Losen Solicitors,', '', 'I would like to make an enquiry.', `Name: ${data.get('name')}`, `Contact: ${data.get('reply')}`, `About: ${data.get('area')}`, `Message: ${data.get('message')}`].join('\n');
    const to = 'losensolicitors@gmail.com', subject = 'Website enquiry - Losen Solicitors';
    open(`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank', 'noopener,noreferrer');
    const fallback = document.createElement('a');
    fallback.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    fallback.textContent = 'Open it in your email app instead';
    $('.form-status', form).replaceChildren('Your message is ready in Gmail. Press Send there to finish. ', fallback, '.');
  });
}

$$('.year').forEach(element => { element.textContent = new Date().getFullYear(); });

/* ---------- Common questions: the answer eases in when opened ---------- */
$$('.faq details').forEach(item => item.addEventListener('toggle', () => {
  if (item.open && !reduced) animate($('p', item), { opacity: [0, 1], y: [-8, 0] }, { duration: .4, ease: EASE });
}));

/* ---------- Client portal clock: Lagos time, or a countdown once an opening date is set ---------- */
const clock = $('.clock');
if (clock) {
  const opens = Date.parse(clock.dataset.opens);
  const label = $('.clock-time', clock), note = $('.clock-note', clock);
  const lagos = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const hands = ['hour', 'minute', 'second'].map(name => $(`.hand-${name}`, clock));
  let turns = null;
  const tick = () => {
    const now = new Date();
    const [hours, minutes, seconds] = lagos.format(now).split(':').map(Number);
    const day = hours * 3600 + minutes * 60 + seconds;
    const angles = [day / 120, day / 10, day * 6];
    hands.forEach((hand, index) => {
      // Set the style directly: Motion would turn an SVG group around its own middle, not the centre pin.
      const point = angle => { hand.style.transform = `rotate(${angle}deg)`; };
      const from = turns?.[index], to = angles[index];
      // The second hand lands with a small mechanical bounce.
      if (!reduced && index === 2 && from < to) animate(from, to, { type: 'spring', stiffness: 520, damping: 17, onUpdate: point });
      else point(to);
    });
    turns = angles;
    const left = opens - now;
    if (left > 0) {
      const total = Math.floor(left / 1000);
      label.textContent = `${Math.floor(total / 86400)}d ${Math.floor(total / 3600) % 24}h ${Math.floor(total / 60) % 60}m ${total % 60}s`;
      note.textContent = 'until the portal opens';
    } else {
      label.textContent = [hours, minutes, seconds].map(part => String(part).padStart(2, '0')).join(':');
      note.textContent = 'Lagos, Nigeria';
    }
    setTimeout(tick, 1000 - Date.now() % 1000 + 5);
  };
  tick();
  if (!reduced) animate('.clock .ticks line', { opacity: [0, 1] }, { duration: .5, delay: stagger(.012) }).finished.then(() => $$('.clock .ticks line').forEach(line => line.style.removeProperty('opacity'))).catch(() => {});
}

/* ---------- Moving gold cracks behind the sections ---------- */
addCracks($$('main > section:not(.hero, .facts)'), { reduced, finePointer });
