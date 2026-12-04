/* Cotización de proyectos a medida y ampliaciones.
   Redirige al formulario unificado sin pedir datos redundantes. */
(function () {
  const RANGOS = [
    { id: 'compacta', label: 'Compacta / Refugio', area: '25–50 m²', note: 'Segunda vivienda, primera etapa o parcela pequeña.' },
    { id: 'familiar', label: 'Familiar Costa / Valle', area: '55–95 m²', note: '2 a 4 dormitorios, distribución a medida.' },
    { id: 'gran', label: 'Gran formato / Parcela', area: '100–180+ m²', note: 'Planta en L, U o doble altura según terreno.' },
  ];

  const AMP_TIPOS = [
    { id: 'suite', label: 'Dormitorio en suite / habitaciones', tip: 'Crece tu familia sin mudarte.' },
    { id: 'piso', label: 'Segundo piso liviano', tip: 'Más m² cuidando la estructura existente.' },
    { id: 'social', label: 'Cocina, living o home office', tip: 'Espacios luminosos y aislados.' },
    { id: 'anexo', label: 'Quincho, terraza o anexo', tip: 'Uso familiar o arriendo en costa/interior.' },
  ];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function openQuote(nextMode, rango, amp) {
    if (typeof window.openPrefabCotizador !== 'function') return;
    if (nextMode === 'ampliacion') {
      window.openPrefabCotizador({
        tipo: 'Ampliación',
        comuna: 'Ovalle',
        estilo: amp ? amp.label : 'Ampliación habitacional',
        layoutNote: amp ? `${amp.label} (${amp.tip})` : 'Ampliación habitacional',
      });
      return;
    }
    const label = rango ? `${rango.label} (${rango.area})` : 'Casa prefabricada a medida';
    window.openPrefabCotizador({
      tipo: 'A medida',
      estilo: label,
      layoutNote: label,
    });
  }

  function renderRangos() {
    const root = document.getElementById('pf-featured');
    if (!root) return;
    root.replaceChildren();
    RANGOS.forEach((item) => {
      const card = el('article', 'pf-card pf-card--featured');
      const top = el('div', 'pf-card-top');
      const area = el('p', 'pf-m2');
      area.append(el('strong', '', item.area.split('–')[0] || item.area), el('span', '', 'm²'));
      if (item.area.includes('+')) area.querySelector('span').textContent = '+ m²';
      top.appendChild(area);
      card.appendChild(top);
      card.appendChild(el('h3', 'pf-name', item.label));
      card.appendChild(el('p', 'pf-spec', item.area));
      card.appendChild(el('p', 'pf-note', item.note));
      const button = el('button', 'btn btn-primary pf-quote', 'Cotizar este formato');
      button.type = 'button';
      button.addEventListener('click', () => openQuote('medida', item, null));
      card.appendChild(button);
      root.appendChild(card);
    });
  }

  function renderAmpCards() {
    const root = document.getElementById('amp-grid');
    if (!root || root.childElementCount) return;
    AMP_TIPOS.forEach((item) => {
      const card = el('article', 'amp-card');
      card.appendChild(el('h3', 'amp-card-title', item.label));
      card.appendChild(el('p', 'amp-card-text', item.tip));
      const button = el('button', 'btn btn-primary', 'Cotizar esta ampliación');
      button.type = 'button';
      button.addEventListener('click', () => openQuote('ampliacion', null, item));
      card.appendChild(button);
      root.appendChild(card);
    });
  }

  function init() {
    renderRangos();
    renderAmpCards();

    document.querySelectorAll('[data-open-medida]').forEach((btn) => {
      btn.addEventListener('click', () => openQuote('medida', null, null));
    });
    document.querySelectorAll('[data-open-ampliacion]').forEach((btn) => {
      btn.addEventListener('click', () => openQuote('ampliacion', null, null));
    });

    window.openPrefabMedidaQuote = openQuote;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
