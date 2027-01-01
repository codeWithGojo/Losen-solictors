(() => {
  const root = document.documentElement;
  const body = document.body;
  const intro = document.getElementById('introScreen');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seenIntroKey = 'losen-intro-seen-v1';

  // Keep the requested three-second visual entrance to the first visit in a tab.
  if (intro) {
    let seen = false;
    try { seen = sessionStorage.getItem(seenIntroKey) === '1'; } catch (_) {}
    if (seen || reducedMotion) {
      intro.remove();
    } else {
      body.classList.add('is-intro');
      window.setTimeout(() => {
        intro.classList.add('is-leaving');
        body.classList.remove('is-intro');
        try { sessionStorage.setItem(seenIntroKey, '1'); } catch (_) {}
        window.setTimeout(() => intro.remove(), 850);
      }, 3000);
    }
  }

  // Brief skeleton state on direct lawyer-profile visits.
  document.querySelectorAll('.profile-skeleton').forEach(loader => {
    if (reducedMotion) { loader.remove(); return; }
    window.setTimeout(() => {
      loader.classList.add('is-hidden');
      window.setTimeout(() => loader.remove(), 380);
    }, 650);
  });

  const themeButton = document.querySelector('.theme-toggle');
  themeButton?.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    themeButton.setAttribute('aria-label', next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    try { localStorage.setItem('losen-theme', next); } catch (_) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = next === 'dark' ? '#111412' : '#f8f7f4';
  });

  const header = document.getElementById('siteHeader');
  const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 30);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const menuButton = document.querySelector('.menu-toggle');
  const mobileNav = document.getElementById('mobileNav');
  menuButton?.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    mobileNav?.classList.toggle('is-open', open);
  });
  mobileNav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    menuButton?.setAttribute('aria-expanded', 'false');
    mobileNav.classList.remove('is-open');
  }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') {
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
      mobileNav?.classList.remove('is-open');
      menuButton.focus();
    }
  });

  // Fade and rise sections into view; reveal immediately for browsers without IntersectionObserver.
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reducedMotion) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealItems.forEach(el => observer.observe(el));
  } else {
    revealItems.forEach(el => el.classList.add('is-visible'));
  }

  // Edge glow follows the pointer on hover-capable devices.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.edge-glow').forEach(card => {
      card.addEventListener('pointermove', event => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
        card.style.setProperty('--my', `${event.clientY - rect.top}px`);
      });
    });

    // Restrained 3D tilt; disabled on touch and reduced-motion devices.
    if (!reducedMotion) {
      document.querySelectorAll('.tilt-card').forEach(card => {
        card.addEventListener('pointermove', event => {
          const rect = card.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - .5;
          const y = (event.clientY - rect.top) / rect.height - .5;
          card.style.transform = `perspective(1000px) rotateY(${x * 4}deg) rotateX(${y * -4}deg) translateY(-2px)`;
        });
        card.addEventListener('pointerleave', () => { card.style.transform = ''; });
      });
    }
  }


  // Hide the fixed header while moving down; restore it when the reader reverses direction.
  let lastScrollY = window.scrollY;
  let scrollTicking = false;
  const updateScrollChrome = () => {
    const currentY = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(100, Math.max(0, currentY / maxScroll * 100));
    root.style.setProperty('--scroll-progress', progress + '%');
    if (header) {
      const menuOpen = menuButton?.getAttribute('aria-expanded') === 'true';
      if (currentY < 80 || currentY < lastScrollY - 6 || menuOpen) {
        header.classList.remove('is-hidden');
      } else if (currentY > lastScrollY + 8) {
        header.classList.add('is-hidden');
      }
    }
    lastScrollY = currentY;
    scrollTicking = false;
  };
  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      window.requestAnimationFrame(updateScrollChrome);
      scrollTicking = true;
    }
  }, { passive: true });
  window.addEventListener('resize', updateScrollChrome, { passive: true });
  updateScrollChrome();

  // Keep the desktop navigation's current section clear without changing page content.
  const navLinks = [...document.querySelectorAll('.desktop-nav a[href^="#"]')];
  const navSections = navLinks
    .map(link => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);
  if ('IntersectionObserver' in window && navSections.length) {
    const sectionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navLinks.forEach(link => {
          if (link.getAttribute('href') === '#' + entry.target.id) {
            link.setAttribute('aria-current', 'location');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      });
    }, { rootMargin: '-28% 0px -58% 0px' });
    navSections.forEach(section => sectionObserver.observe(section));
  }

  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
