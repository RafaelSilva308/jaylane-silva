/* Scheduling modal — LP Mariana Martins */
(function () {
  'use strict';

  const API_BASE = window.SCHEDULING_API_BASE || 'http://localhost:3001';

  const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MONTHS = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];

  const state = {
    viewYear: null,
    viewMonth: null,       // 1-12
    slotsByDate: {},       // { "YYYY-MM-DD": ["09:00", ...] }
    selectedDate: null,
    selectedTime: null,
    loading: false,
    submitting: false,
  };

  // ---------- DOM ----------
  const $ = (sel) => document.querySelector(sel);

  const overlay = $('#scheduling-modal');
  const closeBtn = $('#sch-close');
  const monthLabel = $('#sch-month-label');
  const prevBtn = $('#sch-prev');
  const nextBtn = $('#sch-next');
  const daysGrid = $('#sch-days');
  const slotsWrap = $('#sch-slots-wrap');
  const slotsGrid = $('#sch-slots');
  const slotsEmpty = $('#sch-slots-empty');
  const stepCalendar = $('#sch-step-calendar');
  const stepForm = $('#sch-step-form');
  const stepSuccess = $('#sch-step-success');
  const form = $('#sch-form');
  const summaryText = $('#sch-summary-text');
  const backBtn = $('#sch-back');
  const submitBtn = $('#sch-submit');
  const errorBox = $('#sch-error');
  const successText = $('#sch-success-text');
  const closeSuccessBtn = $('#sch-success-close');
  const loadingBox = $('#sch-loading');

  // ---------- Helpers ----------
  function todayParts() {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  }

  function todayStr() {
    const { y, m, d } = todayParts();
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function formatDateBR(dateStr) {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }

  function firstWeekdayOfMonth(y, m) {
    return new Date(y, m - 1, 1).getDay();
  }

  function daysInMonth(y, m) {
    return new Date(y, m, 0).getDate();
  }

  function setStep(step) {
    stepCalendar.classList.toggle('active', step === 'calendar');
    stepForm.classList.toggle('active', step === 'form');
    stepSuccess.classList.toggle('active', step === 'success');
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.style.display = msg ? 'block' : 'none';
  }

  // ---------- Data ----------
  async function fetchMonth(year, month) {
    state.loading = true;
    loadingBox.style.display = 'flex';
    daysGrid.style.display = 'none';
    try {
      const res = await fetch(`${API_BASE}/api/availability?year=${year}&month=${month}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.slotsByDate = data.slotsByDate || {};
    } catch (err) {
      console.error('[scheduling] falha ao carregar disponibilidade', err);
      state.slotsByDate = {};
      showError('Não foi possível carregar as datas. Verifique se o servidor está rodando.');
    } finally {
      state.loading = false;
      loadingBox.style.display = 'none';
      daysGrid.style.display = 'grid';
    }
  }

  // ---------- Render ----------
  function renderCalendar() {
    const { viewYear: y, viewMonth: m } = state;
    monthLabel.textContent = `${MONTHS[m - 1]} ${y}`;

    const today = todayStr();
    const { y: ty, m: tm } = todayParts();
    const isCurrentMonth = (y === ty && m === tm);
    const isPastMonth = (y < ty) || (y === ty && m < tm);
    prevBtn.disabled = isPastMonth || isCurrentMonth;

    const leading = firstWeekdayOfMonth(y, m);
    const total = daysInMonth(y, m);
    const mm = String(m).padStart(2, '0');

    const frag = document.createDocumentFragment();

    for (let i = 0; i < leading; i++) {
      const cell = document.createElement('div');
      cell.className = 'sch-day empty';
      frag.appendChild(cell);
    }

    for (let d = 1; d <= total; d++) {
      const dd = String(d).padStart(2, '0');
      const dateStr = `${y}-${mm}-${dd}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sch-day';
      btn.textContent = d;

      const hasSlots = (state.slotsByDate[dateStr] || []).length > 0;
      const isPast = dateStr < today;

      if (dateStr === today) btn.classList.add('today');

      if (isPast || !hasSlots) {
        btn.classList.add('disabled');
      } else {
        btn.classList.add('available');
        btn.addEventListener('click', () => selectDate(dateStr, btn));
      }

      if (dateStr === state.selectedDate) btn.classList.add('selected');

      frag.appendChild(btn);
    }

    daysGrid.innerHTML = '';
    daysGrid.appendChild(frag);
  }

  function renderSlots() {
    slotsGrid.innerHTML = '';
    if (!state.selectedDate) {
      slotsWrap.style.display = 'none';
      return;
    }
    const slots = state.slotsByDate[state.selectedDate] || [];
    slotsWrap.style.display = 'block';
    if (slots.length === 0) {
      slotsEmpty.style.display = 'block';
      slotsGrid.style.display = 'none';
      return;
    }
    slotsEmpty.style.display = 'none';
    slotsGrid.style.display = 'grid';
    slots.forEach((time) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sch-slot';
      btn.textContent = time;
      if (time === state.selectedTime) btn.classList.add('selected');
      btn.addEventListener('click', () => {
        state.selectedTime = time;
        goToForm();
      });
      slotsGrid.appendChild(btn);
    });
  }

  // ---------- Interactions ----------
  function selectDate(dateStr) {
    state.selectedDate = dateStr;
    state.selectedTime = null;
    renderCalendar();
    renderSlots();
  }

  async function changeMonth(delta) {
    let y = state.viewYear;
    let m = state.viewMonth + delta;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    state.viewYear = y;
    state.viewMonth = m;
    state.selectedDate = null;
    state.selectedTime = null;
    await fetchMonth(y, m);
    renderCalendar();
    renderSlots();
  }

  function goToForm() {
    showError('');
    summaryText.innerHTML =
      `<strong>${formatDateBR(state.selectedDate)}</strong> às <strong>${state.selectedTime}</strong>`;
    setStep('form');
  }

  async function submitForm(ev) {
    ev.preventDefault();
    if (state.submitting) return;

    const fd = new FormData(form);
    const payload = {
      clientName: (fd.get('clientName') || '').trim(),
      clientPhone: (fd.get('clientPhone') || '').trim(),
      serviceDescription: (fd.get('serviceDescription') || '').trim(),
      date: state.selectedDate,
      time: state.selectedTime,
    };

    showError('');
    state.submitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Enviando...';

    try {
      const res = await fetch(`${API_BASE}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);

      successText.innerHTML =
        `Seu horário está confirmado para <strong>${formatDateBR(payload.date)}</strong> às <strong>${payload.time}</strong>.`
        + (data.warnings?.length
          ? `<br><br><small style="color:#b08000;">Obs: entraremos em contato para confirmar (aviso automático pendente: ${data.warnings.join(', ')}).</small>`
          : '');
      setStep('success');
      form.reset();
    } catch (err) {
      showError(err.message || 'Falha ao enviar. Tente novamente.');
    } finally {
      state.submitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Confirmar agendamento';
    }
  }

  // ---------- Open / Close ----------
  async function open() {
    const { y, m } = todayParts();
    state.viewYear = y;
    state.viewMonth = m;
    state.selectedDate = null;
    state.selectedTime = null;
    showError('');
    setStep('calendar');
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    await fetchMonth(y, m);
    renderCalendar();
    renderSlots();
  }

  function close() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  // ---------- Wire up ----------
  document.addEventListener('click', (ev) => {
    const trigger = ev.target.closest('[data-open-scheduling]');
    if (trigger) {
      ev.preventDefault();
      open();
    }
  });

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (ev) => {
    if (ev.target === overlay) close();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && overlay.classList.contains('open')) close();
  });

  prevBtn.addEventListener('click', () => changeMonth(-1));
  nextBtn.addEventListener('click', () => changeMonth(1));

  backBtn.addEventListener('click', () => {
    state.selectedTime = null;
    setStep('calendar');
    renderSlots();
  });

  form.addEventListener('submit', submitForm);
  closeSuccessBtn.addEventListener('click', close);

  // Render static weekdays row
  const weekdaysRow = document.getElementById('sch-weekdays');
  if (weekdaysRow && !weekdaysRow.childElementCount) {
    WEEKDAYS.forEach((w) => {
      const el = document.createElement('div');
      el.className = 'sch-weekday';
      el.textContent = w;
      weekdaysRow.appendChild(el);
    });
  }
})();
