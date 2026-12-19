/* ==========================================================================
   NEXUS GAMERS LOUNGE — Pricing, Multi-Bay Booking & Theme Controller
   ========================================================================== */

(() => {
  const STORAGE_KEY = 'nexus_lounge_bookings_v2';
  const THEME_KEY = 'nexus_theme_override';

  const PS5_BAYS = ['ps5-1', 'ps5-2', 'ps5-3'];
  const PS5_COOP_RATES = { 1: 120, 2: 170, 3: 220, 4: 270 };
  const XBOX_RATES = { 1: 120, 2: 170 };

  const TIME_SLOTS = [
    { hour: 11, label: '11:00 AM' },
    { hour: 12, label: '12:00 PM' },
    { hour: 13, label: '1:00 PM' },
    { hour: 14, label: '2:00 PM' },
    { hour: 15, label: '3:00 PM' },
    { hour: 16, label: '4:00 PM' },
    { hour: 17, label: '5:00 PM' },
    { hour: 18, label: '6:00 PM' },
    { hour: 19, label: '7:00 PM' },
    { hour: 20, label: '8:00 PM' },
    { hour: 21, label: '9:00 PM' },
    { hour: 22, label: '10:00 PM' }
  ];

  // ------------------------------------------------------------------------
  // Theme (Device Default + Manual Toggle)
  // ------------------------------------------------------------------------
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const systemLightQuery = window.matchMedia('(prefers-color-scheme: light)');

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage error
    }
  });

  systemLightQuery.addEventListener('change', (e) => {
    try {
      if (!localStorage.getItem(THEME_KEY)) {
        applyTheme(e.matches ? 'light' : 'dark');
      }
    } catch {
      applyTheme(e.matches ? 'light' : 'dark');
    }
  });

  // ------------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------------
  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDisplayDate(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function formatTimeDecimal(hourVal) {
    const whole = Math.floor(hourVal);
    const mins = Math.round((hourVal - whole) * 60);
    const suffix = whole >= 12 && whole < 24 ? 'PM' : 'AM';
    const h12 = whole % 12 === 0 ? 12 : whole % 12;
    return `${h12}:${String(mins).padStart(2, '0')} ${suffix}`;
  }

  function formatDurationLabel(hours) {
    if (hours === 0.5) return '30 Min';
    return `${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
  }

  // ------------------------------------------------------------------------
  // Storage & Sample Seed
  // ------------------------------------------------------------------------
  function loadBookings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);

      const today = getTodayISO();
      const seeded = [
        {
          id: 'NX-1042',
          platform: 'ps5',
          assignedBays: ['ps5-1'],
          stationLabel: 'PS5 • 2 Players (1 PS5 Co-op)',
          date: today,
          startHour: 18,
          hours: 2,
          snacks: [],
          total: 340,
          guestName: 'Rohan (Sample)',
          guestPhone: '98765 00001',
          isSampleSeed: true
        },
        {
          id: 'NX-1043',
          platform: 'sim',
          assignedBays: ['sim-1'],
          stationLabel: 'Driving Simulator',
          date: today,
          startHour: 19,
          hours: 0.5,
          snacks: [{ name: 'Cold Coffee', price: 60 }],
          total: 160,
          guestName: 'Kabir (Sample)',
          guestPhone: '98765 00002',
          isSampleSeed: true
        }
      ];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    } catch {
      return [];
    }
  }

  function saveBookings(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  // ------------------------------------------------------------------------
  // Booking State
  // ------------------------------------------------------------------------
  let bookings = loadBookings();
  const state = {
    platform: 'ps5', // 'ps5' | 'xbox' | 'sim'
    players: 1,      // 1..4 for ps5, 1..2 for xbox, 1 for sim
    mode: 'coop',    // 'coop' | 'separate' (ps5 only when players 2 or 3)
    date: getTodayISO(),
    hours: 1,        // 0.5 (sim only) | 1 | 2 | 3 | 4
    startHour: null,
    snacks: []
  };

  // DOM References
  const platformSelector = document.getElementById('platformSelector');
  const playersRow = document.getElementById('playersRow');
  const playerSelector = document.getElementById('playerSelector');
  const setupModeBlock = document.getElementById('setupModeBlock');
  const modeSelector = document.getElementById('modeSelector');
  const bookingDateInput = document.getElementById('bookingDate');
  const durationSelector = document.getElementById('durationSelector');
  const slotsGrid = document.getElementById('slotsGrid');
  const bayAvailabilityNote = document.getElementById('bayAvailabilityNote');
  const snacksSelector = document.getElementById('snacksSelector');
  const bookingForm = document.getElementById('bookingForm');

  const summaryStation = document.getElementById('summaryStation');
  const summaryDateTime = document.getElementById('summaryDateTime');
  const summaryRateLabel = document.getElementById('summaryRateLabel');
  const summaryStationCost = document.getElementById('summaryStationCost');
  const summarySplitRow = document.getElementById('summarySplitRow');
  const summarySplitCount = document.getElementById('summarySplitCount');
  const summarySplitCost = document.getElementById('summarySplitCost');
  const loungeStatusPill = document.getElementById('loungeStatusPill');
  const summarySnacksRow = document.getElementById('summarySnacksRow');
  const summarySnackCount = document.getElementById('summarySnackCount');
  const summarySnacksCost = document.getElementById('summarySnacksCost');
  const summaryTotal = document.getElementById('summaryTotal');
  const formFeedback = document.getElementById('formFeedback');

  const guestNameInput = document.getElementById('guestName');
  const guestPhoneInput = document.getElementById('guestPhone');

  const bookingCountBadge = document.getElementById('bookingCountBadge');
  const openBookingsBtn = document.getElementById('openBookingsBtn');
  const closeBookingsBtn = document.getElementById('closeBookingsBtn');
  const bookingsModal = document.getElementById('bookingsModal');
  const bookingsList = document.getElementById('bookingsList');

  const ticketModal = document.getElementById('ticketModal');
  const ticketDetails = document.getElementById('ticketDetails');
  const copyTicketBtn = document.getElementById('copyTicketBtn');
  const closeTicketBtn = document.getElementById('closeTicketBtn');
  let lastCreatedBooking = null;

  const demoModal = document.getElementById('demoModal');
  const closeDemoBtn = document.getElementById('closeDemoBtn');
  const DEMO_SEEN_KEY = 'nexus_demo_seen_v1';

  // ------------------------------------------------------------------------
  // Pricing & Availability Logic
  // ------------------------------------------------------------------------
  function getRequiredBaysCount() {
    if (state.platform === 'ps5' && state.mode === 'separate' && (state.players === 2 || state.players === 3)) {
      return state.players;
    }
    return 1;
  }

  function getFreeBaysForSlot(date, startHour, durationHours) {
    const endHour = startHour + durationHours;
    if (endHour > 23) return [];

    const pool =
      state.platform === 'ps5'
        ? PS5_BAYS
        : state.platform === 'xbox'
          ? ['xbox-1']
          : ['sim-1'];

    return pool.filter((bayId) => {
      return !bookings.some((b) => {
        if (b.date !== date || !b.assignedBays.includes(bayId)) return false;
        const bEnd = b.startHour + b.hours;
        return startHour < bEnd && endHour > b.startHour;
      });
    });
  }

  function calculateSessionPricing() {
    if (state.platform === 'ps5') {
      if (state.mode === 'separate' && (state.players === 2 || state.players === 3)) {
        const hourly = state.players * 120;
        return {
          title: `PS5 • ${state.players} Separate PS5s`,
          rateText: `${state.players} × ₹120/hr × ${formatDurationLabel(state.hours)}`,
          cost: hourly * state.hours
        };
      }
      const hourly = PS5_COOP_RATES[state.players] || 120;
      const modeLabel = state.players === 1 ? '1 Player' : `${state.players} Players (1 PS5 Co-op)`;
      return {
        title: `PS5 • ${modeLabel}`,
        rateText: `${modeLabel} (₹${hourly}/hr × ${formatDurationLabel(state.hours)})`,
        cost: hourly * state.hours
      };
    }

    if (state.platform === 'xbox') {
      const hourly = XBOX_RATES[state.players] || 120;
      const label = state.players === 1 ? '1 Player' : '2 Players (Co-op)';
      return {
        title: `Xbox • ${label}`,
        rateText: `${label} (₹${hourly}/hr × ${formatDurationLabel(state.hours)})`,
        cost: hourly * state.hours
      };
    }

    // Driving Simulator
    const cost = state.hours === 0.5 ? 100 : state.hours * 150;
    return {
      title: 'Driving Simulator',
      rateText: `Sim Rig (${formatDurationLabel(state.hours)})`,
      cost
    };
  }

  // ------------------------------------------------------------------------
  // Renderers
  // ------------------------------------------------------------------------
  function renderPlayerAndModeControls() {
    playersRow.hidden = false;
    const maxPlayers = state.platform === 'ps5' ? 4 : state.platform === 'xbox' ? 2 : 1;
    if (state.players > maxPlayers) state.players = 1;
    if (state.platform !== 'ps5' || state.players === 1 || state.players === 4) {
      state.mode = 'coop';
    }

    playerSelector.innerHTML = '';
    for (let i = 1; i <= 4; i++) {
      const available = i <= maxPlayers;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dur-pill bouncy${available && state.players === i ? ' active' : ''}`;
      btn.textContent = `${i}P`;
      btn.disabled = !available;
      btn.setAttribute('aria-label', `${i} ${i === 1 ? 'Player' : 'Players'}`);
      if (available) {
        btn.addEventListener('click', () => {
          state.players = i;
          if (i === 1 || i === 4) state.mode = 'coop';
          renderPlayerAndModeControls();
          renderSlots();
          renderSummary();
        });
      }
      playerSelector.appendChild(btn);
    }

    // Setup Mode (Co-op vs Separate PS5s — strike off unavailable options)
    setupModeBlock.hidden = false;
    const canSeparate = state.platform === 'ps5' && (state.players === 2 || state.players === 3);
    const coopBtn = modeSelector.querySelector('[data-mode="coop"]');
    const sepBtn = modeSelector.querySelector('[data-mode="separate"]');

    if (coopBtn) {
      coopBtn.disabled = false;
      coopBtn.textContent =
        state.platform === 'ps5'
          ? '1 PS5 (Co-op)'
          : state.platform === 'xbox'
            ? '1 Xbox'
            : '1 Sim Rig';
      coopBtn.classList.toggle('active', state.mode === 'coop');
    }

    if (sepBtn) {
      sepBtn.disabled = !canSeparate;
      sepBtn.classList.toggle('active', canSeparate && state.mode === 'separate');
    }
  }

  function renderDurationControls() {
    const options =
      state.platform === 'sim'
        ? [
            { hours: 0.5, label: '30 Min' },
            { hours: 1, label: '1 hr' },
            { hours: 2, label: '2 hrs' },
            { hours: 3, label: '3 hrs' }
          ]
        : [
            { hours: 1, label: '1 hr' },
            { hours: 2, label: '2 hrs' },
            { hours: 3, label: '3 hrs' },
            { hours: 4, label: '4 hrs' }
          ];

    if (!options.some((o) => o.hours === state.hours)) {
      state.hours = 1;
    }

    durationSelector.innerHTML = '';
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dur-pill bouncy${state.hours === opt.hours ? ' active' : ''}`;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        state.hours = opt.hours;
        renderDurationControls();
        renderSlots();
        renderSummary();
      });
      durationSelector.appendChild(btn);
    });
  }

  function renderSlots() {
    const requiredBays = getRequiredBaysCount();
    bayAvailabilityNote.textContent =
      state.platform === 'ps5'
        ? `(Needs ${requiredBays} of 3 PS5s)`
        : '';

    slotsGrid.innerHTML = '';
    let selectedStillValid = false;

    TIME_SLOTS.forEach((slot) => {
      const freeBays = getFreeBaysForSlot(state.date, slot.hour, state.hours);
      const available = freeBays.length >= requiredBays;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot-btn bouncy';
      btn.textContent = slot.label;
      btn.disabled = !available;

      if (available && state.startHour === slot.hour) {
        btn.classList.add('active');
        selectedStillValid = true;
      }

      btn.addEventListener('click', () => {
        state.startHour = slot.hour;
        formFeedback.textContent = '';
        renderSlots();
        renderSummary();
      });

      slotsGrid.appendChild(btn);
    });

    if (!selectedStillValid) {
      const firstOpen = TIME_SLOTS.find(
        (s) => getFreeBaysForSlot(state.date, s.hour, state.hours).length >= requiredBays
      );
      state.startHour = firstOpen ? firstOpen.hour : null;
      if (state.startHour !== null) {
        const buttons = slotsGrid.querySelectorAll('.slot-btn');
        const idx = TIME_SLOTS.findIndex((s) => s.hour === state.startHour);
        if (buttons[idx]) buttons[idx].classList.add('active');
      }
    }
  }

  function renderSummary() {
    const pricing = calculateSessionPricing();
    summaryStation.textContent = pricing.title;

    const dateLabel = formatDisplayDate(state.date);
    if (state.startHour !== null) {
      const endLabel = formatTimeDecimal(state.startHour + state.hours);
      summaryDateTime.textContent = `${dateLabel} • ${formatTimeDecimal(state.startHour)} – ${endLabel}`;
    } else {
      summaryDateTime.textContent = `${dateLabel} • No slots open for this setup`;
    }

    const snacksCost = state.snacks.reduce((sum, s) => sum + s.price, 0);
    const total = pricing.cost + snacksCost;
    summaryRateLabel.textContent = pricing.rateText;
    summaryStationCost.textContent = `₹${pricing.cost}`;

    if (state.platform !== 'sim' && state.players > 1) {
      summarySplitRow.hidden = false;
      summarySplitCount.textContent = String(state.players);
      summarySplitCost.textContent = `₹${Math.ceil(total / state.players)} each`;
    } else {
      summarySplitRow.hidden = true;
    }

    if (state.snacks.length > 0) {
      summarySnacksRow.hidden = false;
      summarySnackCount.textContent = String(state.snacks.length);
      summarySnacksCost.textContent = `₹${snacksCost}`;
    } else {
      summarySnacksRow.hidden = true;
    }

    summaryTotal.textContent = `₹${total}`;
  }

  function updateLoungeStatus() {
    if (!loungeStatusPill) return;
    const hour = new Date().getHours();
    const isOpen = hour >= 11 && hour < 23;
    loungeStatusPill.textContent = isOpen ? 'Open Now • Until 11 PM' : 'Opens 11:00 AM';
    loungeStatusPill.classList.toggle('is-closed', !isOpen);
  }

  function updateBookingBadge() {
    const userBookings = bookings.filter((b) => !b.isSampleSeed);
    bookingCountBadge.textContent = String(userBookings.length);
  }

  function renderBookingsModal() {
    const userBookings = bookings.filter((b) => !b.isSampleSeed);
    if (userBookings.length === 0) {
      bookingsList.innerHTML = `<p class="ticket-sub">No appointments yet. Pick a rig and time slot to book.</p>`;
      return;
    }

    bookingsList.innerHTML = '';
    userBookings.slice().reverse().forEach((b) => {
      const item = document.createElement('div');
      item.className = 'booking-item';
      item.innerHTML = `
        <div>
          <h4>${b.stationLabel} · ${b.id}</h4>
          <p>${formatDisplayDate(b.date)} · ${formatTimeDecimal(b.startHour)} – ${formatTimeDecimal(b.startHour + b.hours)} (${formatDurationLabel(b.hours)})</p>
          <p>Total: ₹${b.total}${b.snacks.length ? ` · Snacks: ${b.snacks.map(s => s.name).join(', ')}` : ''}</p>
        </div>
        <button type="button" class="glass-btn glass-btn-ghost cancel-btn bouncy" data-cancel-id="${b.id}">Cancel</button>
      `;
      bookingsList.appendChild(item);
    });

    bookingsList.querySelectorAll('[data-cancel-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cancel-id');
        bookings = bookings.filter((b) => b.id !== id);
        saveBookings(bookings);
        updateBookingBadge();
        renderBookingsModal();
        renderSlots();
        renderSummary();
      });
    });
  }

  function openModal(modalEl) {
    modalEl.hidden = false;
    modalEl.setAttribute('aria-hidden', 'false');
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
    modalEl.setAttribute('aria-hidden', 'true');
  }

  // ------------------------------------------------------------------------
  // Event Listeners
  // ------------------------------------------------------------------------
  function selectPlatform(platform) {
    state.platform = platform;
    platformSelector.querySelectorAll('.choice-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.platform === platform);
    });
    renderPlayerAndModeControls();
    renderDurationControls();
    renderSlots();
    renderSummary();
  }

  platformSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-platform]');
    if (!btn) return;
    selectPlatform(btn.dataset.platform);
  });

  modeSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (!btn) return;
    state.mode = btn.dataset.mode;
    renderPlayerAndModeControls();
    renderSlots();
    renderSummary();
  });

  document.querySelectorAll('.select-station-jump').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectPlatform(btn.getAttribute('data-preset'));
      document.getElementById('book').scrollIntoView({ behavior: 'smooth' });
    });
  });

  bookingDateInput.min = getTodayISO();
  bookingDateInput.value = state.date;
  bookingDateInput.addEventListener('change', () => {
    state.date = bookingDateInput.value || getTodayISO();
    renderSlots();
    renderSummary();
  });

  snacksSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.snack-chip');
    if (!btn) return;
    btn.classList.toggle('active');
    const name = btn.dataset.snack;
    const price = Number(btn.dataset.price);
    const exists = state.snacks.findIndex((s) => s.name === name);
    if (exists >= 0) {
      state.snacks.splice(exists, 1);
    } else {
      state.snacks.push({ name, price });
    }
    renderSummary();
  });

  bookingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    formFeedback.textContent = '';

    const guestName = guestNameInput.value.trim();
    const guestPhone = guestPhoneInput.value.trim();

    if (state.startHour === null) {
      formFeedback.textContent = 'Please select an available time slot.';
      return;
    }
    if (!guestName) {
      formFeedback.textContent = 'Please enter your name.';
      guestNameInput.focus();
      return;
    }
    if (guestPhone.length < 7) {
      formFeedback.textContent = 'Please enter a valid phone number.';
      guestPhoneInput.focus();
      return;
    }

    const requiredBays = getRequiredBaysCount();
    const freeBays = getFreeBaysForSlot(state.date, state.startHour, state.hours);
    if (freeBays.length < requiredBays) {
      formFeedback.textContent = 'Selected slot just filled up. Please pick another.';
      renderSlots();
      return;
    }

    const assignedBays = freeBays.slice(0, requiredBays);
    const pricing = calculateSessionPricing();
    const snacksCost = state.snacks.reduce((sum, s) => sum + s.price, 0);
    const total = pricing.cost + snacksCost;

    const newBooking = {
      id: `NX-${Math.floor(1000 + Math.random() * 9000)}`,
      platform: state.platform,
      assignedBays,
      stationLabel: pricing.title,
      date: state.date,
      startHour: state.startHour,
      hours: state.hours,
      snacks: [...state.snacks],
      total,
      guestName,
      guestPhone,
      isSampleSeed: false
    };

    bookings.push(newBooking);
    lastCreatedBooking = newBooking;
    saveBookings(bookings);
    updateBookingBadge();
    renderSlots();
    renderSummary();

    if (copyTicketBtn) copyTicketBtn.textContent = 'Copy Pass';

    ticketDetails.innerHTML = `
      <div class="ticket-row"><span>Booking ID</span><strong>${newBooking.id}</strong></div>
      <div class="ticket-row"><span>Guest</span><strong>${newBooking.guestName}</strong></div>
      <div class="ticket-row"><span>Setup</span><strong>${newBooking.stationLabel}</strong></div>
      <div class="ticket-row"><span>Assigned Bay(s)</span><strong>${newBooking.assignedBays.map(b => b.toUpperCase()).join(', ')}</strong></div>
      <div class="ticket-row"><span>Date</span><strong>${formatDisplayDate(newBooking.date)}</strong></div>
      <div class="ticket-row"><span>Time</span><strong>${formatTimeDecimal(newBooking.startHour)} – ${formatTimeDecimal(newBooking.startHour + newBooking.hours)}</strong></div>
      ${newBooking.snacks.length ? `<div class="ticket-row"><span>Snacks</span><strong>${newBooking.snacks.map(s => s.name).join(', ')}</strong></div>` : ''}
      <div class="ticket-row"><span>Pay at Lounge</span><strong>₹${newBooking.total}</strong></div>
      <div class="ticket-row"><span>Location</span><strong>1st Floor, 13/3 &amp; 13/4, Yelahanka New Town, Bengaluru 560064 (4H3C+P5 Bengaluru, Karnataka)</strong></div>
    `;

    openModal(ticketModal);
    guestNameInput.value = '';
    guestPhoneInput.value = '';
  });

  openBookingsBtn.addEventListener('click', () => {
    renderBookingsModal();
    openModal(bookingsModal);
  });

  closeBookingsBtn.addEventListener('click', () => closeModal(bookingsModal));
  closeTicketBtn.addEventListener('click', () => closeModal(ticketModal));

  if (copyTicketBtn) {
    copyTicketBtn.addEventListener('click', async () => {
      if (!lastCreatedBooking) return;
      const b = lastCreatedBooking;
      const text = [
        `NEXUS Gamers Lounge — Booking ${b.id}`,
        `Setup: ${b.stationLabel} (${b.assignedBays.map((x) => x.toUpperCase()).join(', ')})`,
        `When: ${formatDisplayDate(b.date)} • ${formatTimeDecimal(b.startHour)} – ${formatTimeDecimal(b.startHour + b.hours)}`,
        `Total: ₹${b.total} (Pay at lounge)`,
        `Address: 1st Floor, 13/3 & 13/4, 4th Phase, Yelahanka New Town, Bengaluru 560064 (4H3C+P5 Bengaluru, Karnataka)`
      ].join('\n');
      try {
        await navigator.clipboard.writeText(text);
        copyTicketBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyTicketBtn.textContent = 'Copy Pass';
        }, 2000);
      } catch {
        copyTicketBtn.textContent = 'Pass Ready';
      }
    });
  }

  [ticketModal, bookingsModal, demoModal].forEach((modal) => {
    if (!modal) return;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  if (closeDemoBtn && demoModal) {
    closeDemoBtn.addEventListener('click', () => {
      closeModal(demoModal);
      try {
        localStorage.setItem(DEMO_SEEN_KEY, '1');
      } catch {
        // Ignore storage error
      }
    });

    try {
      if (!localStorage.getItem(DEMO_SEEN_KEY)) {
        openModal(demoModal);
      }
    } catch {
      openModal(demoModal);
    }
  }

  // Scroll Reveal
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // FAQ Accordion
  const faqList = document.getElementById('faqList');
  if (faqList) {
    faqList.addEventListener('click', (e) => {
      const trigger = e.target.closest('.faq-trigger');
      if (!trigger) return;
      const item = trigger.closest('.faq-item');
      const panel = item.querySelector('.faq-panel');
      const isOpen = item.classList.contains('open');

      // Close other items for a clean minimalist feel
      faqList.querySelectorAll('.faq-item.open').forEach((other) => {
        if (other !== item) {
          other.classList.remove('open');
          other.querySelector('.faq-trigger').setAttribute('aria-expanded', 'false');
          other.querySelector('.faq-panel').hidden = true;
        }
      });

      item.classList.toggle('open', !isOpen);
      trigger.setAttribute('aria-expanded', String(!isOpen));
      panel.hidden = isOpen;
    });
  }

  // Initial Render
  updateLoungeStatus();
  renderPlayerAndModeControls();
  renderDurationControls();
  renderSlots();
  renderSummary();
  updateBookingBadge();
})();
