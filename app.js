(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const quietPointer = window.matchMedia('(hover: none), (pointer: coarse)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ========================================================================
     1. Полоса прогресса скролла + состояние шапки
     ======================================================================== */
  const headerEl = document.querySelector('.site-header');

  const progressWrap = document.createElement('div');
  progressWrap.className = 'scroll-progress';
  progressWrap.setAttribute('aria-hidden', 'true');
  const progressBar = document.createElement('div');
  progressBar.className = 'scroll-progress__bar';
  progressWrap.appendChild(progressBar);
  document.body.prepend(progressWrap);

  let scrollTicking = false;
  let cachedMaxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  let lastScrolled = null;

  function updateMaxScroll() {
    cachedMaxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function updateScrollEffects() {
    scrollTicking = false;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const progress = cachedMaxScroll > 0 ? Math.min(Math.max(scrollY / cachedMaxScroll, 0), 1) : 0;

    progressBar.style.transform = `scaleX(${progress})`;

    const isScrolled = scrollY > 16;
    if (headerEl && isScrolled !== lastScrolled) {
      lastScrolled = isScrolled;
      headerEl.classList.toggle('is-scrolled', isScrolled);
    }
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(updateScrollEffects);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'resize',
    () => {
      updateMaxScroll();
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(updateScrollEffects);
      }
    },
    { passive: true }
  );

  if ('ResizeObserver' in window) {
    const docResizeObserver = new ResizeObserver(() => {
      updateMaxScroll();
    });
    docResizeObserver.observe(document.documentElement);
  }

  updateScrollEffects();

  /* ========================================================================
     2. Плавный анимированный скролл по якорным ссылкам (easeOutCubic)
     ======================================================================== */
  function smoothScrollTo(targetY, duration = 680) {
    if (reducedMotion.matches) {
      window.scrollTo(0, targetY);
      return;
    }

    const startY = window.scrollY || window.pageYOffset || 0;
    const distance = targetY - startY;
    if (Math.abs(distance) < 4) return;

    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const t = reducedMotion.matches ? 1 : Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      window.scrollTo(0, startY + distance * eased);

      if (t < 1) {
        requestAnimationFrame(step);
      }
    }

    requestAnimationFrame(step);
  }

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;

      const target = document.querySelector(href);
      if (!target) return;

      event.preventDefault();
      if (href === '#privacy') {
        target.querySelector('[aria-expanded="false"]')?.click();
      }
      const headerOffset = headerEl ? headerEl.offsetHeight + 16 : 80;
      const targetY =
        href === '#top'
          ? 0
          : Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);

      smoothScrollTo(targetY, 680);
      if (history.replaceState) {
        history.replaceState(null, '', href);
      }
    });
  });

  /* ========================================================================
     3. Каскадное появление блоков при скролле (Scroll Reveal)
     ======================================================================== */
  if (!reducedMotion.matches && 'IntersectionObserver' in window) {
    const revealTargets = [];

    const singleSelectors = [
      '.section-head',
      '.security-banner',
      '.specs-wrap',
      '.glass-compare',
      '.demo-shell',
      '.profit-calc',
      '.final-panel',
      '.site-footer .footer-inner'
    ];
    singleSelectors.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el) => {
        el.setAttribute('data-reveal', '');
        revealTargets.push(el);
      });
    });

    const staggerGroups = [
      '.security-grid .security-point',
      '.features-grid .feature-card',
      '.pricing-grid .pricing-card',
      '.install-grid .install-card',
      '.quickstart-card',
      '.faq-list .faq-item'
    ];
    staggerGroups.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el, idx) => {
        el.setAttribute('data-reveal', '');
        el.style.setProperty('--reveal-delay', `${Math.min(idx * 45, 135)}ms`);
        revealTargets.push(el);
      });
    });

    document.documentElement.classList.add('js-reveal-ready');

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.12) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -40px 0px'
      }
    );

    revealTargets.forEach((el) => observer.observe(el));
    reducedMotion.addEventListener?.('change', () => {
      if (!reducedMotion.matches) return;
      observer.disconnect();
      document.documentElement.classList.remove('js-reveal-ready');
    });
  }

  /* ========================================================================
     4. Интерактивное превью и пиксельная сетка
     ======================================================================== */
  const dashboard = document.querySelector('.dashboard');
  const swatches = dashboard.querySelectorAll('[data-swatch]');
  const streamButton = dashboard.querySelector('.dash-stream');
  const hero = dashboard.closest('.hero');
  const soundButton = dashboard.querySelector('[data-ui-sound]');

  // Тихий отклик только по явному действию пользователя.
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audio;
  soundButton.hidden = !AudioEngine;
  function playClick(frequency = 670) {
    if (!audio || audio.state !== 'running' || soundButton.getAttribute('aria-pressed') !== 'true') return;
    const now = audio.currentTime;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.setValueAtTime(frequency, now);
    tone.frequency.exponentialRampToValueAtTime(frequency * 0.7, now + 0.055);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    tone.connect(gain).connect(audio.destination);
    tone.start(now);
    tone.stop(now + 0.07);
  }

  soundButton.addEventListener('click', async () => {
    const enable = soundButton.getAttribute('aria-pressed') !== 'true';
    try {
      if (enable) {
        audio ??= new AudioEngine();
        await audio.resume();
      } else {
        await audio.suspend();
      }
      soundButton.setAttribute('aria-pressed', String(enable));
      soundButton.title = enable ? 'Выключить звук интерфейса' : 'Включить звук интерфейса';
      if (enable) playClick();
    } catch {
      soundButton.hidden = true;
      showToast('Браузер не разрешил воспроизведение звука');
    }
  });

  // Линии создаются один раз. При смене палитры браузер перекрашивает весь слой через CSS.
  hero.querySelectorAll('.hero-waves g').forEach((group, side) => {
    for (let i = 0; i < 34; i++) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const y = i * 5;
      const bend = side ? 50 : 0;
      path.setAttribute('d', `M-10 ${66 + y + bend} C155 ${310 - y}, 240 ${80 + y * 2}, 445 ${315 + bend} S670 500, 740 460`);
      path.setAttribute('opacity', String(0.08 + 0.23 * (1 - i / 34)));
      group.appendChild(path);
    }
  });

  function applyTheme(button) {
    dashboard.dataset.theme = button.dataset.swatch;
    dashboard.querySelector('.theme-name').textContent = button.title;
    swatches.forEach(swatch => swatch.setAttribute('aria-pressed', String(swatch === button)));
    const style = getComputedStyle(dashboard);
    const accent = style.getPropertyValue('--accent').trim();
    const tint = style.getPropertyValue('--tint').trim();
    hero.style.setProperty('--hero-accent', accent);
    hero.style.setProperty('--hero-tint', tint);
    setPixelPalette?.(accent, tint);
  }

  swatches.forEach(button => {
    button.addEventListener('click', () => {
      applyTheme(button);
      playClick(760);
    });
  });

  streamButton.addEventListener('click', () => {
    const streaming = dashboard.classList.toggle('is-streaming');
    streamButton.setAttribute('aria-pressed', String(streaming));
    dashboard.querySelectorAll('[data-private], .bar-tip').forEach(el => {
      el.setAttribute('aria-hidden', String(streaming));
    });
    dashboard.querySelector('[data-private-status]').textContent = streaming ? 'Данные скрыты' : 'Данные видны';
    playClick(streaming ? 460 : 650);
  });

  // Координаты берём относительно неподвижной рамки только один раз за кадр.
  function trackPointer(element, draw, reset) {
    let frame, x, y;
    function clear() {
      cancelAnimationFrame(frame);
      frame = null;
      reset();
    }
    element.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || !finePointer.matches || reducedMotion.matches) return;
      x = event.clientX;
      y = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const rect = element.getBoundingClientRect();
        draw(x - rect.left, y - rect.top, rect);
      });
    }, { passive: true });
    ['pointerleave', 'pointercancel', 'focusin'].forEach(name => element.addEventListener(name, clear));
    reducedMotion.addEventListener?.('change', clear);
    finePointer.addEventListener?.('change', clear);
  }

  trackPointer(dashboard.parentElement, (x, y, rect) => {
    dashboard.style.transform = `rotateX(${(0.5 - y / rect.height) * 4}deg) rotateY(${(x / rect.width - 0.5) * 5}deg)`;
  }, () => dashboard.style.removeProperty('transform'));

  document.querySelectorAll('.feature-card, .pricing-card, .install-card, .quickstart-card').forEach(card => {
    card.classList.add('spotlight');
    trackPointer(card, (x, y) => {
      card.style.setProperty('--spot-x', x + 'px');
      card.style.setProperty('--spot-y', y + 'px');
      card.classList.add('is-lit');
    }, () => card.classList.remove('is-lit'));
  });

  const proCard = document.querySelector('.pricing-card--pro');
  if ('IntersectionObserver' in window) {
    let visible = false;
    const updateBeam = () => proCard.classList.toggle('in-view', visible && !document.hidden);
    const beamObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateBeam();
    });
    beamObserver.observe(proCard);
    document.addEventListener('visibilitychange', updateBeam);
  }

  function enablePixelGrid() {
    const canvas = document.getElementById('pixel-grid');
    const context = canvas.getContext('2d');
    if (!context) return;

    const CELL = 14;
    let colors;
    const pixels = new Map();
    const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    let columns;
    let rows;
    let snakes;
    let previousCell;
    let lastFrame;
    let frame;

    function illuminate(x, y, alpha, color) {
      const key = y * columns + x;
      const pixel = pixels.get(key);
      if (pixel && pixel.alpha > alpha) return;
      pixels.set(key, {
        x: x * CELL + 1,
        y: y * CELL + 1,
        alpha,
        color: color ?? pixel?.color ?? colors[Math.floor(Math.random() * colors.length)]
      });
    }

    function resetTrail() {
      previousCell = null;
    }

    function trail(event) {
      if (event.pointerType === 'touch') return;
      const x = Math.floor(event.clientX / CELL);
      const y = Math.floor(event.clientY / CELL);
      if (x < 0 || y < 0 || x >= columns || y >= rows) {
        resetTrail();
        return;
      }

      const start = previousCell ?? { x, y };
      const dx = x - start.x;
      const dy = y - start.y;
      const steps = Math.max(Math.abs(dx), Math.abs(dy));
      for (let i = 1; i < steps; i++) {
        illuminate(Math.round(start.x + dx * i / steps), Math.round(start.y + dy * i / steps), 0.9);
      }
      illuminate(x, y, 0.9);
      previousCell = { x, y };
    }

    function advance(snake) {
      if (Math.random() < 0.2) {
        const turn = Math.random() < 0.5 ? 1 : 3;
        snake.direction = (snake.direction + turn) % 4;
      }
      const [dx, dy] = directions[snake.direction];
      snake.x = (snake.x + dx + columns) % columns;
      snake.y = (snake.y + dy + rows) % rows;
      illuminate(snake.x, snake.y, 0.32, snake.color);
    }

    function paint() {
      const now = performance.now();
      const dt = (now - lastFrame) / 1000;
      lastFrame = now;
      for (const snake of snakes) {
        if (now >= snake.next) {
          advance(snake);
          snake.next = now + 95 + Math.random() * 15;
        }
      }
      for (const [key, pixel] of pixels) {
        context.clearRect(pixel.x, pixel.y, 12, 12);
        if (pixel.alpha <= 0) {
          pixels.delete(key);
          continue;
        }
        context.fillStyle = pixel.color;
        context.globalAlpha = pixel.alpha;
        context.fillRect(pixel.x, pixel.y, 12, 12);
        pixel.alpha -= dt * 0.75;
      }
      frame = requestAnimationFrame(paint);
    }

    function updateGrid() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', trail);
      document.documentElement.removeEventListener('pointerleave', resetTrail);
      resetTrail();
      pixels.clear();
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      if (document.hidden || reducedMotion.matches || !canvas.width || !canvas.height) return;

      columns = Math.ceil(canvas.width / CELL);
      rows = Math.ceil(canvas.height / CELL);
      lastFrame = performance.now();
      snakes = [
        { x: Math.floor(columns * 0.1), y: Math.floor(rows * 0.3), direction: 1, color: colors[0], next: lastFrame }
      ];
      if (!quietPointer.matches) {
        snakes.push({
          x: Math.floor(columns * 0.9), y: Math.floor(rows * 0.7),
          direction: 3, color: colors[1], next: lastFrame + 50
        });
        document.addEventListener('pointermove', trail, { passive: true });
        document.documentElement.addEventListener('pointerleave', resetTrail);
      }
      frame = requestAnimationFrame(paint);
    }

    window.addEventListener('resize', updateGrid);
    document.addEventListener('visibilitychange', updateGrid);
    quietPointer.addEventListener?.('change', updateGrid);
    reducedMotion.addEventListener?.('change', updateGrid);
    return (accent, tint) => {
      colors = [tint, accent, accent + 'c0', tint + 'b0', accent + '88'];
      updateGrid();
    };
  }

  const setPixelPalette = enablePixelGrid();
  applyTheme(dashboard.querySelector('[data-swatch][aria-pressed="true"]'));

  /* ========================================================================
     5. Тост-уведомления
     ======================================================================== */
  const toastEl = document.getElementById('toast');
  let toastHideTimer = null;
  let toastRemoveTimer = null;

  function showToast(message) {
    if (!toastEl) return;

    clearTimeout(toastHideTimer);
    clearTimeout(toastRemoveTimer);

    toastEl.textContent = message;
    toastEl.hidden = false;

    requestAnimationFrame(() => {
      toastEl.classList.add('is-visible');
    });

    toastHideTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      toastRemoveTimer = setTimeout(() => {
        toastEl.hidden = true;
      }, 260);
    }, 2800);
  }

  /* ========================================================================
     6. Копирование в буфер обмена (с фоллбэком для мобильных WebView)
     ======================================================================== */
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Запасной вариант ниже
      }
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    const previousFocus = document.activeElement;
    const container = previousFocus.closest('[role="dialog"]') || document.body;
    container.appendChild(textarea);
    textarea.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (_) {
      copied = false;
    } finally {
      textarea.remove();
      previousFocus.focus({ preventScroll: true });
    }
    return copied;
  }

  function getShareUrl() {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      return `${window.location.origin}${window.location.pathname}`;
    }
    return window.location.href;
  }

  document.querySelectorAll('[data-copy-link]').forEach((btn) => {
    const label = btn.querySelector('span');
    const originalLabel = label?.textContent;
    let resetTimer;
    btn.addEventListener('click', async () => {
      const ok = await copyText(getShareUrl());
      if (ok) trackMetrikaGoal('copy_pc_link');
      if (label) {
        clearTimeout(resetTimer);
        btn.classList.toggle('is-copied', ok);
        label.textContent = ok ? '✓ Ссылка скопирована — отправь себе в Избранное' : originalLabel;
        if (ok) {
          resetTimer = setTimeout(() => {
            btn.classList.remove('is-copied');
            label.textContent = originalLabel;
          }, 4000);
        }
      }
      showToast(
        ok
          ? 'Ссылка скопирована — отправьте её себе на ПК'
          : 'Не удалось скопировать. Скопируйте адрес из строки браузера'
      );
    });
  });

  const modalSteps = document.querySelector('[data-install-steps]').cloneNode(true);
  modalSteps.classList.add('steps-list--compact');
  document.querySelector('[data-modal-steps]').replaceWith(modalSteps);

  const browserSelectors = document.querySelectorAll('[data-browser]');
  function selectBrowser(address) {
    browserSelectors.forEach(select => {
      select.value = address;
      const copy = select.parentElement.querySelector('[data-copy-text]');
      copy.dataset.copyText = address;
      copy.textContent = address;
      copy.setAttribute('aria-label', 'Скопировать ' + address);
    });
  }

  const browsers = [
    [/YaBrowser\//, 'browser://extensions'],
    [/Edg\//, 'edge://extensions'],
    [/OPR\//, 'opera://extensions']
  ];
  const detected = browsers.find(([pattern]) => pattern.test(navigator.userAgent));
  selectBrowser(navigator.brave ? 'brave://extensions' : detected?.[1] ?? 'chrome://extensions');
  browserSelectors.forEach(select => {
    select.addEventListener('change', () => selectBrowser(select.value));
  });

  document.querySelectorAll('[data-copy-text]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-text');
      if (!text) return;
      const ok = await copyText(text);
      showToast(ok ? `Скопировано: ${text}` : `Скопируйте вручную: ${text}`);
    });
  });

  /* ========================================================================
     7. Сравнение тем, калькулятор и песочница
     ======================================================================== */
  function initComparison(figure) {
    const stage = figure.querySelector('.compare-stage');
    const range = stage.querySelector('.compare-range');
    const original = stage.querySelector('.market');
    const glass = original.cloneNode(true);
    glass.classList.add('market--glass');
    original.after(glass);

    function render() {
      stage.style.setProperty('--split', range.value + '%');
      range.setAttribute('aria-valuetext', 'До ' + range.value + '%, после ' + (100 - range.value) + '%');
    }
    function move(event) {
      const rect = stage.getBoundingClientRect();
      range.valueAsNumber = Math.max(0, Math.min(100, Math.round(100 * (event.clientX - rect.left) / rect.width)));
      render();
    }
    // Указатель работает на всей сцене. Для клавиатуры и скринридеров оставляем нативный range.
    let touchStartX;
    stage.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      range.focus({ preventScroll: true });
      stage.setPointerCapture(event.pointerId);
      touchStartX = event.pointerType === 'touch' ? event.clientX : null;
      if (touchStartX === null) move(event);
    });
    stage.addEventListener('pointermove', event => {
      if (!event.isPrimary || !stage.hasPointerCapture(event.pointerId)) return;
      // Не сдвигаем шторку в начале вертикальной прокрутки.
      if (touchStartX !== null && Math.abs(event.clientX - touchStartX) < 6) return;
      touchStartX = null;
      move(event);
    });
    stage.addEventListener('pointerup', event => {
      if (event.isPrimary && stage.hasPointerCapture(event.pointerId)) move(event);
    });
    // При pointerup или pointercancel браузер сам освобождает захват.
    range.addEventListener('input', render);
    render();
  }

  function initProfitCalculator(root) {
    // Алгоритм #sf-lot-calc в SellerFlow 2.0.2. Для обеих кнопок вывода ставки совпадают.
    const PAYOUT_RATES = {
      sbp: { rate: 0.06, min: 60, fixed: 0 },
      card_ru: { rate: 0.06, min: 60, fixed: 0 }
    };
    const PRO_PRICE = 149;

    function parseCalcNumber(value) {
      const raw = String(value ?? '').trim().replace(/\s+/g, '').replace(/₽$/, '').replace(',', '.');
      if (!/^\d+(?:\.\d{1,4})?$/.test(raw)) return NaN;
      const n = Number(raw);
      return Number.isSafeInteger(Math.round(n * 10000)) ? n : NaN;
    }

    function lotProfit(price, feePct, cost, boost, method, batch) {
      const pFee = price * (feePct / 100);
      const onBalance = price - pFee;
      const percent = onBalance * method.rate;
      const wFee = onBalance <= 0 ? 0 : batch ? percent : Math.max(method.min, percent + method.fixed);
      const net = onBalance - wFee - cost - boost;
      return { pFee, onBalance, wFee, net };
    }

    function targetPrice(target, feePct, cost, boost, method, batch) {
      const required = target + cost + boost;
      if (!required || feePct >= 100) return 0;
      const balance = Math.max(batch ? 0 : required + method.min,
        (required + (batch ? 0 : method.fixed)) / (1 - method.rate));
      let price = Math.ceil(balance / (1 - feePct / 100));
      const units = n => Math.round(n * 10000);
      const meetsTarget = p => units(lotProfit(p, feePct, cost, boost, method, batch).net) >= units(target);
      if (Number.isSafeInteger(price) && meetsTarget(price - 1)) price--;
      while (Number.isSafeInteger(price) && !meetsTarget(price)) price++;
      return Number.isSafeInteger(price) ? price : 0;
    }

    const form = root.querySelector('form');
    const fields = form.elements;
    const ranges = form.querySelectorAll('[data-range]');
    const presets = form.querySelectorAll('[data-boost]');
    const error = form.querySelector('.calc-error');
    const result = Object.fromEntries(Array.from(root.querySelectorAll('[data-result]'), el => [el.dataset.result, el]));
    const summary = root.querySelectorAll('[data-summary]');
    const copy = root.querySelector('[data-copy-price]');
    const output = root.querySelector('output');
    const rubles = new Intl.NumberFormat('ru-RU');
    const hours = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
    const plural = new Intl.PluralRules('ru-RU');
    const orderWords = { one: 'заказ', few: 'заказа', many: 'заказов' };
    const formatRub = n => rubles.format(Math.round(n) || 0) + ' ₽';
    const expense = n => (Math.round(n) > 0 ? '−' : '') + formatRub(n);
    let shownPrice, priceFrame, announceTimer;

    function showPrice(price) {
      cancelAnimationFrame(priceFrame);
      copy.dataset.price = String(price);
      const from = shownPrice;
      const start = performance.now();
      function draw(now) {
        const t = reducedMotion.matches || document.hidden || from == null || from === price
          ? 1 : Math.min(1, Math.max(0, (now - start) / 180));
        shownPrice = t === 1 ? price : from + (price - from) * (1 - (1 - t) ** 3);
        result.price.textContent = formatRub(shownPrice);
        if (t < 1) priceFrame = requestAnimationFrame(draw);
      }
      draw(start);
    }

    function showError(message) {
      cancelAnimationFrame(priceFrame);
      shownPrice = null;
      error.textContent = message;
      error.hidden = false;
      copy.disabled = true;
      delete copy.dataset.price;
      output.value = '';
      for (const item of Object.values(result)) item.textContent = '—';
      for (const item of summary) item.textContent = '—';
    }

    function update() {
      clearTimeout(announceTimer);
      const values = {};
      for (const key of ['target', 'cost', 'boost', 'orders', 'minutes', 'fee']) {
        values[key] = parseCalcNumber(fields[key].value);
        const invalid = !Number.isFinite(values[key]) || (key === 'orders' && !Number.isInteger(values[key]));
        if (key !== 'fee') fields[key].setAttribute('aria-invalid', String(invalid));
      }
      const { target, cost, boost, orders, minutes, fee } = values;
      const method = PAYOUT_RATES[fields.payout.value];
      const batch = fields.mode.value === 'batch';
      form.querySelector('[data-fee-note]').textContent = batch
        ? '6% от баланса без минимума на каждый заказ.'
        : '6% от баланса, минимум 60 ₽ за вывод.';
      root.querySelector('[data-payout-name]').textContent = fields.payout.value === 'sbp' ? 'СБП' : 'на карту РФ';
      for (const range of ranges) {
        const value = values[range.dataset.range];
        if (!Number.isFinite(value)) continue;
        range.value = value;
        range.style.setProperty('--progress', (range.valueAsNumber / range.max * 100) + '%');
      }
      presets.forEach(btn => btn.setAttribute('aria-pressed', String(Number(btn.dataset.boost) === boost)));
      if (!Object.values(values).every(Number.isFinite) || !Number.isInteger(orders)) {
        showError('Введите неотрицательные числа, например 1 200,50. Количество заказов должно быть целым.');
        return;
      }

      const price = targetPrice(target, fee, cost, boost, method, batch);
      if (!price && target + cost + boost > 0) {
        showError('Слишком большая сумма.');
        return;
      }
      const { pFee, onBalance, wFee, net } = lotProfit(price, fee, cost, boost, method, batch);
      const needed = net > 0 ? Math.ceil(PRO_PRICE / net) : 0;
      const savedHours = orders * minutes / 60;
      const monthlyProfit = orders * net - PRO_PRICE;
      error.hidden = true;
      copy.disabled = false;
      showPrice(price);
      result.fee.textContent = expense(pFee);
      result.balance.textContent = formatRub(onBalance);
      result.withdraw.textContent = expense(wFee);
      result.expenses.textContent = expense(cost + boost);
      result.net.textContent = formatRub(net);
      result.margin.textContent = (price > 0 ? Math.round((net / price) * 100) : 0) + '%';
      result.payback.textContent = needed
        ? rubles.format(needed) + ' ' + orderWords[plural.select(needed)]
        : 'Нет прибыли';
      result.hours.textContent = savedHours > 0 && savedHours < 0.01 ? '< 0,01 ч' : hours.format(savedHours) + ' ч';
      result.month.textContent = formatRub(monthlyProfit);
      result.month.classList.toggle('is-negative', monthlyProfit < 0);
      for (const item of summary) {
        item.textContent = item.dataset.summary === 'price' ? formatRub(price) : result[item.dataset.summary].textContent;
      }
      announceTimer = setTimeout(() => {
        output.value = 'Цена лота ' + formatRub(price) + '. Чистая прибыль ' + formatRub(net)
          + '. Для покрытия Pro — ' + result.payback.textContent + '. Экономия ' + result.hours.textContent + '.';
      }, 300);
    }

    form.addEventListener('submit', event => event.preventDefault());
    form.addEventListener('input', event => {
      const input = event.target;
      if (input.dataset.range) fields[input.dataset.range].value = input.value;
      if (input.type === 'radio') playClick();
      update();
    });
    presets.forEach(btn => btn.addEventListener('click', () => {
      fields.boost.value = btn.dataset.boost;
      update();
      playClick();
    }));
    copy.addEventListener('click', async () => {
      const price = copy.dataset.price;
      showToast(await copyText(price) ? 'Цена скопирована' : 'Цена для копирования — ' + price + ' ₽');
    });
    update();
  }

  initComparison(document.querySelector('[data-compare]'));
  initProfitCalculator(document.querySelector('[data-profit-calc]'));

  // Состояние чата и расчёт для тестового заказа независимы от формы цены.
  const demoRoot = document.querySelector('[data-demo]');

  if (demoRoot) {
    const buyerInput = demoRoot.querySelector('[data-sandbox-buyer]');
    const itemInput = demoRoot.querySelector('[data-sandbox-item]');
    const priceInput = demoRoot.querySelector('[data-sandbox-price]');
    const payout = demoRoot.querySelector('[data-sandbox-payout]');
    const clearBtn = demoRoot.querySelector('[data-sandbox-clear]');
    const actionBtns = Array.from(demoRoot.querySelectorAll('[data-sandbox-action]'));
    const reviewBtns = Array.from(demoRoot.querySelectorAll('[data-sandbox-review]'));

    const avatarEl = demoRoot.querySelector('[data-demo-avatar]');
    const buyerDisplayEl = demoRoot.querySelector('[data-demo-buyer]');
    const itemPreviewEl = demoRoot.querySelector('[data-demo-item-preview]');
    const messagesEl = demoRoot.querySelector('[data-demo-messages]');
    const emptyEl = demoRoot.querySelector('[data-sandbox-empty]');
    const typingEl = demoRoot.querySelector('[data-demo-typing]');
    const typingTextEl = demoRoot.querySelector('[data-demo-typing-text]');

    const profitEl = demoRoot.querySelector('[data-demo-profit]');
    const profitNoteEl = demoRoot.querySelector('[data-demo-profit-note]');
    const stockCountEl = demoRoot.querySelector('[data-demo-stock-count]');
    const lotStateEl = demoRoot.querySelector('[data-demo-lot-state]');
    const stockListEl = demoRoot.querySelector('[data-demo-stock-list]');
    const logListEl = demoRoot.querySelector('[data-demo-log-list]');

    const INITIAL_KEYS = [
      'SF-8K4P-91XM-Q2',
      'SF-4L7W-20ZN-R8',
      'SF-9T2B-65VC-K4'
    ];

    let stockState = [];
    let pendingTimers = [];
    let orderNumber = 84921;

    function getOrderData() {
      const buyer = (buyerInput && buyerInput.value.trim()) || 'vortex_gg';
      const item = (itemInput && itemInput.value.trim()) || 'Steam Key · Global Edition';
      const rawPrice = priceInput ? Number(priceInput.value) : 390;
      const price = Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : 390;
      const balance = price * 0.9;
      const fee = Math.max(balance * 0.06, payout.value === 'single' ? 60 : 0);
      const net = Math.round((balance - fee) * 100) / 100;
      return { buyer, item, price, net };
    }

    function formatRub(value) {
      return `${value.toLocaleString('ru-RU', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2 })} ₽`;
    }

    function getNowTime() {
      const now = new Date();
      return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }

    function getLogTime() {
      const now = new Date();
      return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    }

    function makeInitials(name) {
      const clean = name.replace(/[^a-zA-Zа-яА-Я0-9]/g, '');
      return (clean.slice(0, 2) || 'SF').toUpperCase();
    }

    function clearPendingTimers() {
      pendingTimers.forEach((id) => clearTimeout(id));
      pendingTimers = [];
      if (typingEl) typingEl.hidden = true;
    }

    function syncPreview(confirmed = false) {
      const { buyer, item, price, net } = getOrderData();

      if (avatarEl) avatarEl.textContent = makeInitials(buyer);
      if (buyerDisplayEl) buyerDisplayEl.textContent = buyer;
      if (itemPreviewEl) itemPreviewEl.textContent = `${item} · ${formatRub(price)}`;

      if (profitEl) {
        profitEl.textContent = formatRub(net);
        profitEl.classList.toggle('is-ok', confirmed && net >= 0);
        profitEl.classList.toggle('is-warn', net < 0);
      }

      if (profitNoteEl) {
        profitNoteEl.textContent = payout.value === 'single'
          ? 'Отдельный вывод · Playerok 10%, СБП 6% (мин. 60 ₽)'
          : 'Пакетный вывод · Playerok 10%, СБП 6%';
      }
    }

    function renderStock() {
      if (!stockListEl) return;
      stockListEl.innerHTML = '';

      let available = 0;
      stockState.forEach((entry) => {
        if (!entry.used) available += 1;

        const li = document.createElement('li');
        li.className = `demo-stock-row${entry.used ? ' is-used' : ''}`;

        const codeSpan = document.createElement('span');
        codeSpan.className = 'mono';
        codeSpan.textContent = entry.code;

        const stateSpan = document.createElement('span');
        stateSpan.className = 'demo-stock-pill';
        stateSpan.textContent = entry.used ? 'Выдан' : 'Готов';

        li.append(codeSpan, stateSpan);
        stockListEl.appendChild(li);
      });

      if (stockCountEl) {
        stockCountEl.textContent = `${available} шт.`;
        stockCountEl.classList.toggle('is-warn', available === 0);
      }

      if (lotStateEl) {
        lotStateEl.textContent = available === 0 ? 'Остаток 0 · лот на паузе' : '1 строка = 1 покупка';
        lotStateEl.classList.toggle('is-warn', available === 0);
      }
    }

    function appendLog(text) {
      if (!logListEl) return;
      const li = document.createElement('li');
      li.className = 'demo-log-row';

      const timeSpan = document.createElement('span');
      timeSpan.className = 'demo-log-time';
      timeSpan.textContent = getLogTime();

      const textSpan = document.createElement('span');
      textSpan.className = 'demo-log-text';
      textSpan.textContent = text;

      li.append(timeSpan, textSpan);
      logListEl.appendChild(li);
      logListEl.scrollTop = logListEl.scrollHeight;
    }

    function appendMessage(msg) {
      if (!messagesEl) return;
      if (emptyEl) emptyEl.hidden = true;

      const item = document.createElement('div');
      item.className = `demo-msg demo-msg--${msg.type}`;

      if (msg.type === 'system' || msg.type === 'alert') {
        item.textContent = msg.text;
      } else {
        const meta = document.createElement('div');
        meta.className = 'demo-msg-meta';

        if (typeof msg.stars === 'number') {
          const tagSpan = document.createElement('span');
          tagSpan.className = 'demo-msg-tag demo-msg-rating';

          const labelSpan = document.createElement('span');
          labelSpan.textContent = 'Отзыв';

          const starsWrap = document.createElement('span');
          starsWrap.className = 'rating-stars';
          starsWrap.setAttribute('aria-label', `${msg.stars} из 5`);

          const filled = document.createElement('span');
          filled.className = 'rating-star-filled';
          filled.textContent = '★'.repeat(msg.stars);

          const empty = document.createElement('span');
          empty.className = 'rating-star-empty';
          empty.textContent = '★'.repeat(5 - msg.stars);

          starsWrap.append(filled, empty);
          tagSpan.append(labelSpan, starsWrap);
          meta.appendChild(tagSpan);
        } else if (msg.tag) {
          const tagSpan = document.createElement('span');
          tagSpan.className = 'demo-msg-tag';
          tagSpan.textContent = msg.tag;
          meta.appendChild(tagSpan);
        }

        const timeSpan = document.createElement('span');
        timeSpan.className = 'demo-msg-time mono';
        timeSpan.textContent = msg.time || getNowTime();
        meta.appendChild(timeSpan);
        item.appendChild(meta);

        const body = document.createElement('p');
        body.className = 'demo-msg-text';
        body.textContent = msg.text;
        item.appendChild(body);
      }

      messagesEl.appendChild(item);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function scheduleBotReply(typingLabel, callback, delay = 480) {
      if (reducedMotion.matches) {
        callback();
        return;
      }

      if (typingEl) {
        if (typingTextEl) typingTextEl.textContent = typingLabel;
        typingEl.hidden = false;
      }

      const id = setTimeout(() => {
        if (typingEl) typingEl.hidden = true;
        callback();
      }, delay);

      pendingTimers.push(id);
    }

    function resetSandbox() {
      clearPendingTimers();
      stockState = INITIAL_KEYS.map((code) => ({ code, used: false }));
      renderStock();

      if (messagesEl) {
        Array.from(messagesEl.children).forEach((child) => {
          if (child !== emptyEl) child.remove();
        });
      }
      if (emptyEl) emptyEl.hidden = false;

      if (logListEl) {
        logListEl.innerHTML = '';
        appendLog('Песочница готова · Direct API ожидает событие');
      }

      syncPreview(false);
    }

    function handleAction(action) {
      const { buyer, item, price, net } = getOrderData();
      syncPreview(false);

      if (action === 'buy') {
        orderNumber += 1;
        const nextKey = stockState.find((k) => !k.used);

        appendMessage({
          type: 'system',
          text: `${buyer} оплатил заказ #${orderNumber} · «${item}» (${formatRub(price)})`
        });
        appendLog(`Оплачен заказ #${orderNumber} (${formatRub(price)})`);

        if (!nextKey) {
          appendMessage({
            type: 'alert',
            text: 'На складе 0 ключей — SellerFlow поставил лот на автопаузу. Нажмите «Очистить», чтобы пополнить тестовый склад.'
          });
          appendLog('Склад пуст (0) · автопауза лота и стоп буста');
          return;
        }

        scheduleBotReply('SellerFlow берёт 1 ключ со Склада...', () => {
          nextKey.used = true;
          renderStock();

          appendMessage({
            type: 'bot',
            tag: 'Автовыдача',
            text: `Привет, ${buyer}! Спасибо за покупку «${item}» за ${formatRub(price)}.\nВаш ключ: ${nextKey.code}\nПроверьте активацию и подтвердите заказ — буду благодарен за отзыв!`
          });
          appendLog(`Выдан ключ ${nextKey.code} · автоподтверждение`);

          const left = stockState.filter((k) => !k.used).length;
          if (left === 0) {
            appendLog('Остаток 0 · пуш отправлен, лот поставлен на паузу');
          }
        }, 520);
        return;
      }

      if (action === 'remind') {
        appendLog(`Таймер напоминания для ${buyer}`);
        scheduleBotReply('SellerFlow отправляет напоминание...', () => {
          appendMessage({
            type: 'bot',
            tag: 'Напоминание о подтверждении',
            text: `${buyer}, привет! Напоминаю про заказ «${item}» — если всё успешно активировалось, нажми, пожалуйста, «Подтвердить заказ». Если нужна помощь, просто напиши сюда.`
          });
          appendLog('Отправлено напоминание в чат');
        }, 420);
        return;
      }

      if (action === 'confirm') {
        appendMessage({
          type: 'system',
          text: `${buyer} подтвердил получение заказа «${item}»`
        });
        syncPreview(true);
        appendLog(`Заказ подтверждён · чистая прибыль ${formatRub(net)} · ${payout.selectedOptions[0].textContent}`);

        scheduleBotReply('SellerFlow фиксирует прибыль и благодарит...', () => {
          appendMessage({
            type: 'bot',
            tag: 'После подтверждения',
            text: `Спасибо за подтверждение, ${buyer}! Сделка по «${item}» закрыта. Буду рад, если оставишь пару слов в отзыве — это помогает магазину.`
          });
          appendLog('Обновлена статистика чистой прибыли');
        }, 460);
      }
    }

    function handleReview(stars) {
      const { buyer, item } = getOrderData();

      const buyerTexts = {
        1: 'Ключ не подошёл, ничего не работает!',
        2: 'Пришлось долго разбираться с активацией.',
        3: 'Нормально, но ожидал чуть большего.',
        4: 'Всё пришло быстро, спасибо!',
        5: 'Моментальная выдача, всё работает идеально!'
      };

      const botReplies = {
        1: `Привет, ${buyer}! Очень жаль, что возникла проблема с «${item}». Напиши, пожалуйста, какая ошибка появилась — сразу проверю и оперативно сделаю замену.`,
        2: `Привет, ${buyer}! Извини за неудобства с «${item}». Если остались вопросы по активации, напиши сюда — помогу довести всё до конца.`,
        3: `Спасибо за обратную связь, ${buyer}! Подскажи, что именно можно улучшить по «${item}» — обязательно учту.`,
        4: `Спасибо за хорошую оценку, ${buyer}! Рад, что «${item}» дошёл быстро. Буду рад видеть снова!`,
        5: `Спасибо за 5 ★, ${buyer}! Очень приятно, что «${item}» понравился. Заходи ещё — для постоянных клиентов всегда всё чётко и быстро!`
      };

      appendMessage({
        type: 'buyer',
        stars,
        text: buyerTexts[stars]
      });
      appendLog(`Новый отзыв ${stars} ★ от ${buyer}`);

      scheduleBotReply(`Автоответ на отзыв ${stars} ★...`, () => {
        appendMessage({
          type: 'bot',
          tag: `Автоответ ${stars} ★`,
          text: botReplies[stars]
        });
        appendLog(`Отправлен автоответ на ${stars} ★`);
      }, 450);
    }

    [buyerInput, itemInput, priceInput, payout].forEach((input) => {
      if (input) {
        input.addEventListener('input', () => syncPreview(false));
      }
    });

    actionBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-sandbox-action');
        if (action) handleAction(action);
      });
    });

    reviewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const stars = Number(btn.getAttribute('data-sandbox-review'));
        if (stars >= 1 && stars <= 5) handleReview(stars);
      });
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', resetSandbox);
    }

    resetSandbox();
  }

  /* ========================================================================
     8. Модальное окно установки Chrome
     ======================================================================== */
  const chromeModal = document.getElementById('chrome-install-modal');
  const background = document.querySelectorAll('.site-header, main, .site-footer');
  const closeButton = chromeModal.querySelector('button[data-close-modal]');
  const lastButton = chromeModal.querySelector('.modal-footer button[data-close-modal]');
  let opener;

  function openModal(trigger) {
    opener = trigger;
    chromeModal.hidden = false;
    document.body.classList.add('modal-open');
    background.forEach(element => { element.inert = true; });
    chromeModal.querySelector('.modal-dialog').scrollTop = 0;
    closeButton.focus({ preventScroll: true });
  }

  function closeModal() {
    chromeModal.hidden = true;
    background.forEach(element => { element.inert = false; });
    document.body.classList.remove('modal-open');
    opener?.focus({ preventScroll: true });
  }

  document.querySelectorAll('[data-open-modal="chrome-install"]').forEach(trigger => {
    trigger.addEventListener('click', () => openModal(trigger));
  });
  chromeModal.querySelectorAll('[data-close-modal]').forEach(button => {
    button.addEventListener('click', closeModal);
  });
  chromeModal.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
    } else if (event.key === 'Tab') {
      const first = event.shiftKey ? lastButton : closeButton;
      const last = event.shiftKey ? closeButton : lastButton;
      if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* ========================================================================
     9. Плавный аккордеон FAQ (CSS Grid анимация)
     ======================================================================== */
  const faqItems = Array.from(document.querySelectorAll('.faq-item'));

  faqItems.forEach((item) => {
    const trigger = item.querySelector('.faq-trigger');
    const panel = item.querySelector('.faq-panel');
    if (!trigger || !panel) return;

    panel.hidden = false;
    panel.setAttribute('aria-hidden', 'true');

    trigger.addEventListener('click', () => {
      const willOpen = !item.classList.contains('is-open');

      faqItems.forEach((other) => {
        if (other === item) return;
        const otherTrigger = other.querySelector('.faq-trigger');
        const otherPanel = other.querySelector('.faq-panel');
        other.classList.remove('is-open');
        if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
        if (otherPanel) otherPanel.setAttribute('aria-hidden', 'true');
      });

      item.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
      panel.setAttribute('aria-hidden', String(!willOpen));
    });
  });

  if (location.hash === '#privacy') {
    document.querySelector('#privacy .faq-trigger').click();
  }

  /* ========================================================================
     10. Цели Яндекс Метрики (115206956) без блокировки переходов
     ======================================================================== */
  const isYmDebug = window.location.search.includes('_ym_debug=1');

  if (isYmDebug) {
    setTimeout(() => {
      const ymLoaded = Boolean(window.Ya && (window.Ya.Metrika2 || window.Ya._metrika));
      if (!ymLoaded) {
        console.log('[SF Metrika] Скрипт mc.yandex.ru не загрузился: заблокирован браузером, расширением или сетью');
      } else {
        console.log('[SF Metrika] Скрипт mc.yandex.ru загружен успешно');
      }
      console.log(`[SF Metrika] location.search: ${window.location.search}`);
    }, 2000);
  }

  function trackMetrikaGoal(goalName) {
    const ymLoaded = typeof ym === 'function';
    if (isYmDebug) {
      console.log(`[SF Metrika] reachGoal: ${goalName}, ymLoaded: ${ymLoaded}`);
    }
    try {
      if (ymLoaded) {
        ym(115206956, 'reachGoal', goalName);
      }
    } catch (_) {
      // Игнорируем ошибки блокировщиков рекламы, чтобы ссылки работали всегда
    }
  }

  document.addEventListener('click', (event) => {
    const targetEl = event.target instanceof Element ? event.target : event.target?.parentElement;
    const link = targetEl ? targetEl.closest('a') : null;
    if (!link) return;

    const href = (link.getAttribute('href') || '').toLowerCase();
    const downloadAttr = (link.getAttribute('download') || '').toLowerCase();

    if (
      href.includes('sellerflow-chrome-') ||
      href.endsWith('.zip') ||
      downloadAttr.endsWith('.zip')
    ) {
      trackMetrikaGoal('click_download_zip');
      return;
    }

    if (href.includes('addons.mozilla.org') || link.hasAttribute('data-firefox-link')) {
      trackMetrikaGoal('click_firefox');
      return;
    }

    if (href.includes('funpay.com')) {
      trackMetrikaGoal('click_buy_pro');
    }
  });
})();
