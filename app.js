(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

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
    if (prefersReducedMotion) {
      window.scrollTo(0, targetY);
      return;
    }

    const startY = window.scrollY || window.pageYOffset || 0;
    const distance = targetY - startY;
    if (Math.abs(distance) < 4) return;

    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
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
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const revealTargets = [];

    const singleSelectors = [
      '.section-head',
      '.security-banner',
      '.specs-wrap',
      '.demo-shell',
      '.site-footer .footer-inner'
    ];
    singleSelectors.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el) => {
        el.setAttribute('data-reveal', '');
        revealTargets.push(el);
      });
    });

    const staggerGroups = [
      '.trust-strip .trust-item',
      '.security-grid .security-point',
      '.features-grid .feature-card',
      '.pricing-grid .pricing-card',
      '.install-grid .install-card',
      '.faq-list .faq-item'
    ];
    staggerGroups.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el, idx) => {
        el.setAttribute('data-reveal', '');
        el.style.setProperty('--reveal-delay', `${Math.min(idx * 65, 260)}ms`);
        revealTargets.push(el);
      });
    });

    document.documentElement.classList.add('js-reveal-ready');

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -40px 0px'
      }
    );

    revealTargets.forEach((el) => observer.observe(el));
  }

  /* ========================================================================
     4. Курсорный стеклянный блик на карточках (только ПК)
     ======================================================================== */
  if (supportsFinePointer && !prefersReducedMotion) {
    document.querySelectorAll('.glass-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
        card.style.setProperty('--my', `${event.clientY - rect.top}px`);
      });
    });
  }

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
    document.body.appendChild(textarea);
    textarea.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (_) {
      copied = false;
    } finally {
      document.body.removeChild(textarea);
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
    btn.addEventListener('click', async () => {
      const ok = await copyText(getShareUrl());
      showToast(
        ok
          ? 'Ссылка скопирована — отправьте её себе на ПК'
          : 'Не удалось скопировать. Скопируйте адрес из строки браузера'
      );
    });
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
     7. Интерактивная песочница «Проверить в чате»
     ======================================================================== */
  const demoRoot = document.querySelector('[data-demo]');

  if (demoRoot) {
    const buyerInput = demoRoot.querySelector('[data-sandbox-buyer]');
    const itemInput = demoRoot.querySelector('[data-sandbox-item]');
    const priceInput = demoRoot.querySelector('[data-sandbox-price]');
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
      const net = Math.max(0, Math.round(price * 0.9 * 0.94));
      return { buyer, item, price, net };
    }

    function formatRub(value) {
      return `${value.toLocaleString('ru-RU')} ₽`;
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
        profitEl.textContent = confirmed ? `+${formatRub(net)}` : `~${formatRub(net)}`;
        profitEl.classList.toggle('is-ok', confirmed);
      }

      if (profitNoteEl && !confirmed) {
        profitNoteEl.textContent = 'минус 10% площадка и 6% СБП';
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
      if (prefersReducedMotion) {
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
            tag: 'Автовыдача 24/7',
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
        if (profitNoteEl) {
          profitNoteEl.textContent = 'зачислено чистыми по сделке';
        }
        appendLog(`Заказ подтверждён · чистая прибыль +${formatRub(net)}`);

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

    [buyerInput, itemInput, priceInput].forEach((input) => {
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
  let lastFocusedEl = null;

  function openModal(modal) {
    if (!modal) return;
    lastFocusedEl = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('modal-open');

    const closeBtn = modal.querySelector('[data-close-modal]');
    if (closeBtn) {
      closeBtn.focus();
    }
  }

  function closeModal(modal) {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');

    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  document.querySelectorAll('[data-open-modal="chrome-install"]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      openModal(chromeModal);
    });
  });

  if (chromeModal) {
    chromeModal.querySelectorAll('[data-close-modal]').forEach((closer) => {
      closer.addEventListener('click', () => closeModal(chromeModal));
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && chromeModal && !chromeModal.hidden) {
      closeModal(chromeModal);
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

  /* ========================================================================
     10. Деликатный новогодний снег (только первый экран Hero, пауза вне зоны видимости)
     ======================================================================== */
  const snowCanvas = document.querySelector('[data-hero-snow]');

  if (snowCanvas && !prefersReducedMotion) {
    const ctx = snowCanvas.getContext('2d');
    const heroSection = snowCanvas.closest('.hero');

    if (ctx && heroSection) {
      let width = 0;
      let height = 0;
      let flakes = [];
      let rafId = null;
      let isHeroVisible = true;
      let isScrolling = false;
      let scrollResumeTimer = null;

      function createFlake(randomY = true) {
        const depth = Math.random();
        const alpha = 0.14 + depth * 0.34;
        return {
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -8,
          r: 0.9 + depth * 1.8,
          vy: 0.18 + depth * 0.42,
          vx: (Math.random() - 0.5) * 0.14,
          swayAmp: 0.18 + depth * 0.35,
          swayFreq: 0.004 + Math.random() * 0.006,
          phase: Math.random() * Math.PI * 2,
          color: `rgba(236, 242, 248, ${alpha.toFixed(2)})`
        };
      }

      function resizeSnow() {
        const rect = heroSection.getBoundingClientRect();
        const dpr = 1;
        const nextWidth = Math.max(1, Math.floor(rect.width));
        const nextHeight = Math.max(1, Math.floor(rect.height));

        if (nextWidth === width && nextHeight === height && flakes.length) {
          return;
        }

        width = nextWidth;
        height = nextHeight;

        snowCanvas.width = Math.floor(width * dpr);
        snowCanvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const targetCount = width < 640 ? 18 : 34;
        flakes = Array.from({ length: targetCount }, () => createFlake(true));
      }

      function stopSnow() {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }

      function drawSnow(now) {
        if (!isHeroVisible || document.hidden || isScrolling) {
          rafId = null;
          return;
        }

        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];
          f.y += f.vy;
          f.x += f.vx + Math.sin(now * f.swayFreq + f.phase) * f.swayAmp * 0.35;

          if (f.y > height + 10) {
            flakes[i] = createFlake(false);
            continue;
          }
          if (f.x < -10) f.x = width + 10;
          if (f.x > width + 10) f.x = -10;

          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }

        rafId = requestAnimationFrame(drawSnow);
      }

      function startSnow() {
        if (rafId === null && isHeroVisible && !document.hidden && !isScrolling) {
          rafId = requestAnimationFrame(drawSnow);
        }
      }

      resizeSnow();
      startSnow();

      window.addEventListener('resize', resizeSnow, { passive: true });
      window.addEventListener(
        'scroll',
        () => {
          if (!isHeroVisible || document.hidden) return;
          isScrolling = true;
          stopSnow();
          clearTimeout(scrollResumeTimer);
          scrollResumeTimer = setTimeout(() => {
            isScrolling = false;
            startSnow();
          }, 120);
        },
        { passive: true }
      );
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          stopSnow();
        } else {
          startSnow();
        }
      });

      if ('IntersectionObserver' in window) {
        const snowObserver = new IntersectionObserver(
          (entries) => {
            isHeroVisible = entries.some((entry) => entry.isIntersecting);
            if (isHeroVisible && !document.hidden && !isScrolling) {
              startSnow();
            } else {
              stopSnow();
            }
          },
          { threshold: 0.02 }
        );
        snowObserver.observe(heroSection);
      }
    }
  }

  /* ========================================================================
     11. Цели Яндекс Метрики (115206956) без блокировки переходов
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