'use strict';

const CONFIG = {
  businessEmail: 'contacto@casasprefabricadascoquimbo.cl',
  siteName: 'PrefabCoquimbo',
  ga4Id: 'G-G10232ZBMD',
};

const COMUNAS = [
  'La Serena',
  'Coquimbo',
  'Ovalle',
  'Vicuña',
  'Valle del Elqui',
  'Monte Patria',
  'Punitaqui',
  'Combarbalá',
  'Illapel',
  'Los Vilos',
  'Pichidangui',
  'Tongoy',
  'Guanaqueros',
  'Morrillos',
  'La Higuera',
  'Otra comuna',
];

const TIPOS = [
  { value: 'Modular', label: 'Casa modular' },
  { value: 'A medida', label: 'Casa a medida' },
  { value: 'Ampliación', label: 'Ampliación' },
  { value: 'No sé aún', label: 'No sé aún' },
];

const TERRENOS = ['Sí, listo', 'En compra', 'Aún no'];

const modalState = {
  tipo: '',
  comuna: '',
  terreno: '',
  estilo: '',
  layoutNote: '',
};

function boot() {
  safeInit(initGA4);
  ensureCotizadorUI();
  initInlineCotizadores();
  initCotizadorModal();
  safeInit(initStickyHeader);
  safeInit(initMobileMenu);
  safeInit(initScrollReveal);
  safeInit(initFAQ);
  safeInit(initSmoothScroll);
}

function safeInit(fn) {
  try { fn(); } catch (err) { console.error('[PrefabCoquimbo]', err); }
}

/* ─── GA4 ─── */
function initGA4() {
  if (!CONFIG.ga4Id) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${CONFIG.ga4Id}`;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', CONFIG.ga4Id, { send_page_view: true });
}

function trackEvent(name, params) {
  if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
}

function initStickyHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 24);
  }, { passive: true });
}

function initMobileMenu() {
  const btn = document.getElementById('mobile-menu-btn');
  const menu = document.getElementById('mobile-menu');
  if (!btn || !menu) return;
  const bars = btn.querySelectorAll('span');

  btn.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
      bars[0].style.transform = 'rotate(45deg) translate(5px, 5px)';
      bars[1].style.opacity = '0';
      bars[2].style.transform = 'rotate(-45deg) translate(5px, -5px)';
    } else {
      bars.forEach(b => { b.style.transform = ''; b.style.opacity = ''; });
    }
  });

  document.addEventListener('click', (e) => {
    if (!btn.contains(e.target) && !menu.contains(e.target)) {
      menu.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      bars.forEach(b => { b.style.transform = ''; b.style.opacity = ''; });
    }
  });
}

function initScrollReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length || typeof IntersectionObserver === 'undefined') return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -36px 0px' });
  els.forEach(el => observer.observe(el));
}

function initFAQ() {
  document.querySelectorAll('.faq-item').forEach(item => {
    const btn = item.querySelector('.faq-btn');
    const answer = item.querySelector('.faq-answer');
    if (!btn || !answer) return;
    btn.addEventListener('click', () => {
      const isOpen = item.classList.toggle('open');
      answer.style.maxHeight = isOpen ? answer.scrollHeight + 'px' : '0';
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });
}

function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    if (a.classList.contains('btn-cotizador-main')) return;
    a.addEventListener('click', e => {
      const id = a.getAttribute('href').slice(1);
      const el = document.getElementById(id);
      if (el) {
        e.preventDefault();
        scrollToSection(id);
      }
    });
  });
}

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - 84;
  window.scrollTo({ top, behavior: 'smooth' });
}

function defaultComunaForPage() {
  const preset = document.documentElement.dataset.defaultComuna || '';
  if (preset) return preset;
  const path = location.pathname || '';
  if (path.includes('la-serena')) return 'La Serena';
  if (path.includes('coquimbo')) return 'Coquimbo';
  if (path.includes('ovalle')) return 'Ovalle';
  return '';
}

function buildComunaOptions(selected) {
  return ['<option value="">Elige tu comuna (opcional)</option>']
    .concat(COMUNAS.map((c) => `<option value="${c}"${c === selected ? ' selected' : ''}>${c}</option>`))
    .join('');
}

function buildSimpleFormMarkup(prefix, opts) {
  const o = opts || {};
  const presetComuna = o.comuna || defaultComunaForPage();
  const presetTipo = o.tipo || '';

  return `
  <form class="simple-lead-form" id="${prefix}-form" novalidate>
    <div class="simple-lead-attached" id="${prefix}-attached" hidden>
      <span id="${prefix}-attached-text"></span>
      <button type="button" class="simple-lead-clear" id="${prefix}-attached-clear" aria-label="Quitar detalle adjunto">Quitar</button>
    </div>

    <div class="form-field">
      <span class="form-label">¿Qué estás buscando? <span class="form-opt">(opcional)</span></span>
      <div class="simple-chips" role="group" aria-label="Tipo de proyecto">
        ${TIPOS.map((t) => `<button type="button" class="simple-chip${presetTipo === t.value ? ' is-active' : ''}" data-simple-field="tipo" data-simple-value="${t.value}" aria-pressed="${presetTipo === t.value ? 'true' : 'false'}">${t.label}</button>`).join('')}
      </div>
    </div>

    <div class="form-row">
      <div class="form-field">
        <label class="form-label" for="${prefix}-nombre">Nombre</label>
        <input class="form-input" type="text" id="${prefix}-nombre" name="nombre" placeholder="Tu nombre" autocomplete="name" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="${prefix}-comuna">Comuna o sector</label>
        <select class="form-select" id="${prefix}-comuna" name="comuna">
          ${buildComunaOptions(presetComuna)}
        </select>
      </div>
    </div>

    <p class="simple-contact-hint">Déjanos tu teléfono o correo (al menos uno) para responderte:</p>
    <div class="form-row">
      <div class="form-field">
        <label class="form-label" for="${prefix}-phone">Teléfono / WhatsApp</label>
        <input class="form-input" type="tel" id="${prefix}-phone" name="phone" inputmode="tel" placeholder="+56 9 1234 5678" autocomplete="tel" />
      </div>
      <div class="form-field">
        <label class="form-label" for="${prefix}-email">Correo electrónico</label>
        <input class="form-input" type="email" id="${prefix}-email" name="email" placeholder="nombre@correo.cl" autocomplete="email" />
      </div>
    </div>

    <div class="form-field">
      <span class="form-label">¿Ya tienes terreno? <span class="form-opt">(opcional)</span></span>
      <div class="simple-chips simple-chips--3" role="group" aria-label="Estado del terreno">
        ${TERRENOS.map((t) => `<button type="button" class="simple-chip" data-simple-field="terreno" data-simple-value="${t}" aria-pressed="false">${t}</button>`).join('')}
      </div>
    </div>

    <div class="form-field">
      <label class="form-label" for="${prefix}-detalle">Mensaje breve <span class="form-opt">(opcional)</span></label>
      <textarea class="form-input" id="${prefix}-detalle" name="detalle" rows="2" maxlength="800" placeholder="Ej: metros aproximados, dormitorios o consulta puntual."></textarea>
    </div>

    <div class="cot-hp" aria-hidden="true">
      <label for="${prefix}-web">Sitio web</label>
      <input type="text" id="${prefix}-web" name="website" tabindex="-1" autocomplete="off" />
    </div>

    <p class="cot-modal-error" id="${prefix}-error" role="alert" hidden></p>

    <button type="submit" class="btn btn-primary simple-submit-btn" id="${prefix}-submit">
      Solicitar cotización
    </button>
    <p class="simple-form-footnote">Sin spam ni compromiso. Respondemos directo a tu teléfono o correo.</p>
  </form>

  <div class="simple-lead-success" id="${prefix}-success" hidden>
    <div class="simple-success-badge" aria-hidden="true">✓</div>
    <h3>¡Solicitud recibida!</h3>
    <p id="${prefix}-success-text">Gracias por escribirnos. Revisaremos tu consulta y te contactaremos a la brevedad.</p>
    <div class="simple-success-actions">
      <button type="button" class="btn btn-secondary" id="${prefix}-again">Enviar otra consulta</button>
      ${o.isModal ? `<button type="button" class="btn btn-primary" data-close-modal>Cerrar</button>` : ''}
    </div>
  </div>`;
}

function wireSimpleForm(prefix, stateObj, opts) {
  const form = document.getElementById(`${prefix}-form`);
  const successBox = document.getElementById(`${prefix}-success`);
  if (!form || !successBox) return;

  const errorEl = document.getElementById(`${prefix}-error`);
  const submitBtn = document.getElementById(`${prefix}-submit`);
  const attachedBox = document.getElementById(`${prefix}-attached`);
  const attachedText = document.getElementById(`${prefix}-attached-text`);
  const attachedClear = document.getElementById(`${prefix}-attached-clear`);

  function syncAttached() {
    const note = stateObj.layoutNote || stateObj.estilo || '';
    if (attachedBox && attachedText) {
      attachedBox.hidden = !note;
      attachedText.textContent = note ? `Diseño / formato: ${note}` : '';
    }
  }

  function syncChips() {
    form.querySelectorAll('[data-simple-field]').forEach((btn) => {
      const field = btn.dataset.simpleField;
      const on = stateObj[field] === btn.dataset.simpleValue;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  form.querySelectorAll('[data-simple-field]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const field = btn.dataset.simpleField;
      const val = btn.dataset.simpleValue;
      stateObj[field] = stateObj[field] === val ? '' : val;
      syncChips();
    });
  });

  if (attachedClear) {
    attachedClear.addEventListener('click', () => {
      stateObj.estilo = '';
      stateObj.layoutNote = '';
      syncAttached();
    });
  }

  form.addEventListener('input', () => {
    if (errorEl) errorEl.hidden = true;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errorEl) errorEl.hidden = true;

    const nombreEl = document.getElementById(`${prefix}-nombre`);
    const comunaEl = document.getElementById(`${prefix}-comuna`);
    const phoneEl = document.getElementById(`${prefix}-phone`);
    const emailEl = document.getElementById(`${prefix}-email`);
    const detalleEl = document.getElementById(`${prefix}-detalle`);
    const webEl = document.getElementById(`${prefix}-web`);

    const nombre = (nombreEl?.value || '').trim();
    const comuna = (comunaEl?.value || '').trim();
    const phoneRaw = phoneEl?.value || '';
    const phone = phoneRaw.replace(/\D/g, '');
    const email = (emailEl?.value || '').trim();
    const detalle = (detalleEl?.value || '').trim();
    const website = webEl?.value || '';

    if (nombre.length < 2) {
      showError('Escribe tu nombre para saber cómo dirigirnos a ti.', nombreEl);
      return;
    }
    if (phone && (phone.length < 8 || phone.length > 15)) {
      showError('Ingresa un teléfono válido (mínimo 8 dígitos) o déjalo vacío si prefieres correo.', phoneEl);
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError('Revisa el formato de tu correo electrónico.', emailEl);
      return;
    }
    if (!phone && !email) {
      showError('Déjanos un teléfono o un correo electrónico para poder responderte.', phoneEl);
      return;
    }

    const tipo = stateObj.tipo || 'No sé aún';
    const line = tipo === 'Modular' ? 'modular' : 'prefab';
    const payload = {
      line,
      tipo,
      nombre,
      apellido: '',
      email,
      phone,
      busca: '',
      fuente: '',
      detalle,
      comuna: comuna || 'Por definir',
      terreno: stateObj.terreno || '',
      plazo: '',
      estilo: stateObj.estilo || '',
      layoutNote: stateObj.layoutNote || '',
      page: location.pathname || '/',
      website,
    };

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Enviando…';
    }

    try {
      const res = await fetch('/api/leads.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo enviar la solicitud. Intenta nuevamente.');
      }

      trackEvent('generate_lead', { tipo, comuna: payload.comuna, line, source: prefix });
      trackEvent('cotizador_submit', { tipo, comuna: payload.comuna, line });

      const via = phone && email
        ? 'a tu teléfono o correo'
        : phone
          ? 'al teléfono indicado'
          : 'a tu correo';
      const successText = document.getElementById(`${prefix}-success-text`);
      if (successText) {
        successText.textContent = `Gracias, ${nombre}. Recibimos tu solicitud y te contactaremos ${via} a la brevedad.`;
      }
      form.hidden = true;
      successBox.hidden = false;
    } catch (err) {
      showError(err.message || 'Error de conexión. Intenta nuevamente.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Solicitar cotización';
      }
    }
  });

  const againBtn = document.getElementById(`${prefix}-again`);
  if (againBtn) {
    againBtn.addEventListener('click', () => {
      form.reset();
      stateObj.terreno = '';
      syncChips();
      syncAttached();
      successBox.hidden = true;
      form.hidden = false;
      document.getElementById(`${prefix}-nombre`)?.focus();
    });
  }

  function showError(msg, focusEl) {
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.hidden = false;
    }
    focusEl?.focus();
  }

  return { syncAttached, syncChips, form, successBox, errorEl };
}

/* ─── UI INJECT (modal + sticky en todas las páginas) ─── */
function ensureCotizadorUI() {
  if (!document.getElementById('cotizador-modal')) {
    document.body.insertAdjacentHTML('beforeend', getCotizadorModalHTML());
  }
  if (!document.getElementById('sticky-cot-bar')) {
    const text = document.documentElement.dataset.stickyCot || 'Casas prefabricadas · IV Región';
    document.body.insertAdjacentHTML('beforeend', getStickyBarHTML(text));
  }
}

function getStickyBarHTML(text) {
  return `<div class="sticky-cot-bar" id="sticky-cot-bar">
  <p class="sticky-cot-bar-text">${text}</p>
  <div class="sticky-cot-bar-actions">
    <button type="button" class="btn btn-primary sticky-cot-bar-btn btn-cotizador-main">Solicitar cotización</button>
  </div>
</div>`;
}

function getCotizadorModalHTML() {
  return `<div id="cotizador-modal" class="cot-modal" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="cot-modal-title">
  <div class="cot-modal-overlay" data-close-modal></div>
  <div class="cot-modal-dialog">
    <button type="button" class="cot-modal-close" aria-label="Cerrar formulario" data-close-modal>&times;</button>
    <h2 id="cot-modal-title" class="cot-modal-title">Solicita tu cotización</h2>
    <p class="cot-modal-desc">Déjanos lo justo para orientarte bien, sin compromiso.</p>
    ${buildSimpleFormMarkup('cot-modal', { isModal: true })}
  </div>
</div>`;
}

function initInlineCotizadores() {
  document.querySelectorAll('[data-inline-cotizador]').forEach((mount, idx) => {
    const prefix = `inline-cot-${idx + 1}`;
    const localState = {
      tipo: mount.dataset.presetTipo || '',
      comuna: mount.dataset.presetComuna || defaultComunaForPage(),
      terreno: '',
      estilo: '',
      layoutNote: '',
    };
    mount.innerHTML = buildSimpleFormMarkup(prefix, {
      tipo: localState.tipo,
      comuna: localState.comuna,
      isModal: false,
    });
    wireSimpleForm(prefix, localState, { isModal: false });
  });
}

let modalControls = null;

function initCotizadorModal() {
  modalControls = wireSimpleForm('cot-modal', modalState, { isModal: true });

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.btn-cotizador-main');
    if (!trigger) return;
    e.preventDefault();
    e.stopPropagation();
    openCotizadorModal({
      estilo: trigger.dataset.presetEstilo || '',
      comuna: trigger.dataset.presetComuna || '',
      tipo: trigger.dataset.presetTipo || '',
      layoutNote: trigger.dataset.presetLayout || '',
    });
  });

  const modal = document.getElementById('cotizador-modal');
  if (!modal) return;

  modal.querySelectorAll('[data-close-modal]').forEach(el => {
    el.addEventListener('click', closeCotizadorModal);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) closeCotizadorModal();
  });
}

function openCotizadorModal(presets = {}) {
  const modal = document.getElementById('cotizador-modal');
  if (!modal || !modalControls) return;

  const estilo = presets.estilo || '';
  const comuna = presets.comuna || defaultComunaForPage();
  const tipo = presets.tipo || (estilo ? 'A medida' : '');
  const layoutNote = presets.layoutNote
    || (tipo === 'Modular' ? (window.__prefabModularLayout || '') : '');

  modalState.tipo = tipo;
  modalState.comuna = comuna;
  modalState.terreno = '';
  modalState.estilo = estilo;
  modalState.layoutNote = layoutNote;

  modalControls.form.reset();
  modalControls.form.hidden = false;
  modalControls.successBox.hidden = true;
  if (modalControls.errorEl) modalControls.errorEl.hidden = true;

  const comunaSelect = document.getElementById('cot-modal-comuna');
  if (comunaSelect && comuna) comunaSelect.value = comuna;

  modalControls.syncChips();
  modalControls.syncAttached();

  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('cot-modal-open');

  trackEvent('cotizador_open', {
    preset_tipo: tipo || 'none',
    preset_estilo: estilo || 'none',
    preset_comuna: comuna || 'none',
  });

  const menu = document.getElementById('mobile-menu');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (menu?.classList.contains('open')) {
    menu.classList.remove('open');
    menuBtn?.setAttribute('aria-expanded', 'false');
  }

  setTimeout(() => document.getElementById('cot-modal-nombre')?.focus(), 80);
}

window.openPrefabCotizador = openCotizadorModal;

function closeCotizadorModal() {
  const modal = document.getElementById('cotizador-modal');
  if (!modal) return;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('cot-modal-open');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
