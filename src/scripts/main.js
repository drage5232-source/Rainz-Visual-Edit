(() => {
  const header = document.querySelector('.site-header');
  const toTop = document.querySelector('.to-top');

  // Header border + back-to-top visibility
  const onScroll = () => {
    const y = window.scrollY;
    header && header.classList.toggle('is-scrolled', y > 8);
    toTop && toTop.classList.toggle('is-visible', y > 600);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  toTop && toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // Mobile menu
  const toggle = document.querySelector('.nav-toggle');
  const menu = document.getElementById('mobile-menu');
  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    menu.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      })
    );
  }

  // Language dropdowns
  const langs = document.querySelectorAll('.lang');
  const closeLangs = (except) => langs.forEach((l) => {
    if (l === except) return;
    l.classList.remove('is-open');
    l.querySelector('.lang__btn').setAttribute('aria-expanded', 'false');
  });
  langs.forEach((l) => {
    const btn = l.querySelector('.lang__btn');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !l.classList.contains('is-open');
      closeLangs(l);
      l.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.lang')) closeLangs(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLangs(); });

  // FAQ accordion
  document.querySelectorAll('.faq-item').forEach((item) => {
    const btn = item.querySelector('.faq-q');
    btn.addEventListener('click', () => {
      const open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
  });

  // Count-up rings (about page)
  const runStat = (el) => {
    const target = Number(el.dataset.value || 0);
    const bar = el.querySelector('.bar');
    const out = el.querySelector('.stat__value');
    const circ = 402;
    if (bar) bar.style.strokeDashoffset = String(circ - (circ * Math.min(target, 100)) / 100);
    if (el.hasAttribute('data-static')) return;
    const start = performance.now();
    const dur = 1600;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      out.textContent = Math.round(target * eased) + '%';
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  // Reveal on scroll
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealEls = document.querySelectorAll('[data-reveal]');
  const statEls = document.querySelectorAll('[data-stat]');

  if (!('IntersectionObserver' in window) || reduce) {
    revealEls.forEach((el) => el.classList.add('is-in'));
    statEls.forEach(runStat);
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        if (e.target.hasAttribute('data-stat')) runStat(e.target);
        io.unobserve(e.target);
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
  );
  revealEls.forEach((el) => io.observe(el));
  statEls.forEach((el) => { if (!el.hasAttribute('data-reveal')) io.observe(el); });

  // Contact form: sent to /api/contact, which passes it to the n8n workflow that emails it. If that
  // can't be done, the visitor's email app opens with the message written out instead.
  document.querySelectorAll('form[data-mailto-form]').forEach((form) => {
    const status = (which) => form.querySelectorAll('[data-form-status]').forEach((el) => { el.hidden = el.dataset.formStatus !== which; });
    const value = (name) => (form.elements[name]?.value ?? '').trim();
    const openEmailApp = () => {
      const label = (name) => form.querySelector(`label[for="${form.elements[name]?.id}"]`)?.textContent.trim() || name;
      const lines = ['name', 'email', 'phone'].filter(value).map((n) => `${label(n)}: ${value(n)}`);
      const body = `${value('message')}\n\n${lines.join('\n')}`;
      const subject = `${form.dataset.subject} (${value('name')})`;
      window.location.href = `mailto:${form.dataset.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (document.documentElement.classList.contains('rr-editor-on')) return; // editing the page, not sending
      const button = form.querySelector('button[type="submit"]');
      if (button.getAttribute('aria-busy') === 'true') return;
      button.setAttribute('aria-busy', 'true');
      button.disabled = true;
      status('');
      let sent = false;
      try {
        const res = await fetch('/api/contact/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: value('name'), email: value('email'), phone: value('phone'), message: value('message'),
            website: value('website'), lang: document.documentElement.lang, page: location.pathname,
          }),
        });
        sent = res.ok && (await res.json().catch(() => ({}))).sent === true;
      } catch {
        sent = false;
      }
      button.removeAttribute('aria-busy');
      button.disabled = false;
      if (sent) {
        form.reset();
        status('sent');
      } else {
        status('fallback');
        openEmailApp();
      }
    });
  });
})();
