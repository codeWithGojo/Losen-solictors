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


  // Load the prepared hero assets in small text parts so the static site can serve them reliably.
  const heroMedia = {
    justice: { parts: 13, type: 'image/webp' },
    losen: { parts: 5, type: 'image/webp' },
    legal: { parts: 4, type: 'video/mp4' }
  };
  const heroMediaCache = new Map();
  const heroImage = document.getElementById('heroBackgroundImage');
  const heroVideo = document.getElementById('heroBackgroundVideo');
  let activeHeroVideoUrl = null;
  const getHeroMedia = (key) => {
    if (heroMediaCache.has(key)) return heroMediaCache.get(key);
    const spec = heroMedia[key];
    const promise = Promise.all(Array.from({length:spec.parts},(_,index)=>{
      const part = String(index+1).padStart(2,'0');
      return fetch('/hero-media/' + key + '-' + part + '.txt', {cache:'force-cache'}).then(response=>{
        if(!response.ok) throw new Error('Hero media part unavailable: ' + key + '-' + part);
        return response.text();
      });
    })).then(parts=>parts.join(''));
    heroMediaCache.set(key,promise);
    promise.catch(()=>heroMediaCache.delete(key));
    return promise;
  };
  const setHeroMedia = async (key) => {
    try {
      const spec = heroMedia[key];
      const encoded = await getHeroMedia(key);
      if (spec.type === 'video/mp4') {
        const bytes = Uint8Array.from(atob(encoded),character=>character.charCodeAt(0));
        const blobUrl = URL.createObjectURL(new Blob([bytes],{type:spec.type}));
        if (activeHeroVideoUrl) URL.revokeObjectURL(activeHeroVideoUrl);
        activeHeroVideoUrl = blobUrl;
        heroVideo.src = blobUrl;
        heroVideo.classList.add('is-active');
        heroImage.classList.add('is-hidden');
        heroVideo.load();
        const playResult = heroVideo.play();
        if (playResult && typeof playResult.catch === 'function') playResult.catch(()=>{});
      } else {
        heroVideo.pause();
        heroVideo.classList.remove('is-active');
        heroImage.classList.remove('is-hidden');
        heroImage.src = 'data:' + spec.type + ';base64,' + encoded;
      }
    } catch (error) {
      console.error('Could not load hero media', key, error);
    }
  };
  // Accessible three-message hero rotator.
  const heroSlides = [
    { media: 'justice', kicker: 'ADVICE FOR DECISIONS THAT MATTER', title: 'Know what matters.<br><em>Decide</em> with clarity.', text: 'Legal advice for the decisions, obligations and disagreements that shape businesses and personal interests.' },
    { media: 'losen', kicker: 'FOR THE WORK OF BUSINESS.', title: 'Business decisions,<br><em>properly</em> considered.', text: 'From governance and contracts to tax and regulation, we help identify the legal issues behind the commercial decision.' },
    { media: 'legal', kicker: 'WHEN A DISPUTE TAKES SHAPE', title: 'Understand the risk.<br><em>Choose</em> the response.', text: 'We assess the facts, evidence and available routes so you can make an informed decision about what comes next.' }
  ];
  const heroTitle = document.getElementById('heroSlideTitle');
  const heroText = document.getElementById('heroSlideText');
  const heroKicker = document.getElementById('heroSlideKicker');
  const heroNumber = document.getElementById('heroSlideNumber');
  const heroCopy = document.querySelector('.hero-slide-copy');
  const heroDots = [...document.querySelectorAll('.hero-slide-dot')];
  let activeHeroSlide = 0;
  let heroTimer;
  const showHeroSlide = index => {
    activeHeroSlide = (index + heroSlides.length) % heroSlides.length;
    const slide = heroSlides[activeHeroSlide];
    heroCopy?.classList.add('is-changing');
    window.setTimeout(() => {
      if (heroTitle) heroTitle.innerHTML = slide.title;
      if (heroText) heroText.textContent = slide.text;
      if (heroKicker) heroKicker.textContent = slide.kicker;
      if (heroNumber) heroNumber.textContent = String(activeHeroSlide + 1).padStart(2, '0');
      setHeroMedia(slide.media);
      heroDots.forEach((dot, i) => {
        const active = i === activeHeroSlide;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-pressed', String(active));
      });
      heroCopy?.classList.remove('is-changing');
    }, reducedMotion ? 0 : 180);
  };
  const startHeroRotation = () => {
    if (reducedMotion || heroDots.length < 2) return;
    window.clearInterval(heroTimer);
    heroTimer = window.setInterval(() => showHeroSlide(activeHeroSlide + 1), 6500);
  };
  heroDots.forEach((dot, i) => dot.addEventListener('click', () => {
    showHeroSlide(i);
    startHeroRotation();
  }));
  setHeroMedia(heroSlides[0].media);
  startHeroRotation();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) window.clearInterval(heroTimer);
    else startHeroRotation();
  });

  // Count the firm overview figures when they first enter the viewport.
  const statCounters = document.querySelectorAll('.stat-count');
  const animateCounter = element => {
    const target = Number(element.dataset.count || element.textContent);
    if (reducedMotion || !('requestAnimationFrame' in window)) {
      element.textContent = String(target).padStart(2, '0');
      return;
    }
    const start = performance.now();
    const duration = 1250;
    element.classList.add('is-counting');
    const tick = now => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = String(Math.round(target * eased)).padStart(2, '0');
      if (progress < 1) window.requestAnimationFrame(tick);
      else element.classList.remove('is-counting');
    };
    window.requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window && statCounters.length) {
    const counterObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      });
    }, { threshold: .65 });
    statCounters.forEach(counter => counterObserver.observe(counter));
  }

  // The form opens a pre-addressed Gmail compose window; it does not silently collect data.
  const contactForm = document.getElementById('contactForm');
  contactForm?.addEventListener('submit', event => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    const formData = new FormData(contactForm);
    const message = [
      'Hello Losen Solicitors,',
      '',
      'I would like to make an enquiry.',
      'Name: ' + formData.get('name'),
      'Contact: ' + formData.get('reply'),
      'Message: ' + formData.get('message')
    ].join('\n');
    const gmailCompose = 'https://mail.google.com/mail/?view=cm&fs=1&to=' +
      encodeURIComponent('losensolicitors@gmail.com') +
      '&su=' + encodeURIComponent('Website enquiry - Losen Solicitors') +
      '&body=' + encodeURIComponent(message);
    window.open(gmailCompose, '_blank', 'noopener,noreferrer');
  });

  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
