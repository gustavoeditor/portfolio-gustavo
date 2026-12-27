/* Admin: one shared copy of the catalog, session handling and scoring helpers.
   Every section of the panel reads from here, so lists never disagree and the page
   asks the server for each file only once. */
(() => {
  'use strict';
  const HEADERS = {'Content-Type':'application/json','X-Gustavo-Admin':'1'};
  const NEUTRAL = 74; // Starting mark when the AI is unavailable: the middle of the gallery, never the end.
  const CRITERIA = {production:'Produção',complexity:'Complexidade',professionalism:'Profissionalismo'};
  let originals = null, state = null, inflight = null, stamp = 0, banner = null;

  function sessionExpired() {
    if (banner) return;
    banner = document.createElement('div');
    banner.className = 'session-banner';
    banner.setAttribute('role','alert');
    const text = document.createElement('p');
    text.textContent = 'Sua sessão expirou. Entre de novo em outra aba e volte aqui: o que você já preparou nesta tela continua salvo.';
    const link = document.createElement('a');
    link.className = 'btn primary'; link.href = '/admin'; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'Entrar de novo';
    const done = document.createElement('button');
    done.className = 'btn'; done.type = 'button'; done.textContent = 'Já entrei';
    done.addEventListener('click', async () => {
      done.disabled = true;
      closeBanner();
      try { await request('/api/admin-config'); document.dispatchEvent(new Event('gustavo:session-restored')); }
      catch (_) { /* Still signed out: request() shows the notice again. */ }
    });
    banner.append(text, link, done);
    document.body.append(banner);
  }
  function closeBanner() { banner?.remove(); banner = null; }

  async function request(url, options = {}) {
    let response;
    try { response = await fetch(url, {cache:'no-store', credentials:'same-origin', ...options}); }
    catch (error) {
      if (error?.name === 'AbortError') throw error;
      throw new Error('Sem conexão com o site. Confira a internet e tente de novo.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) sessionExpired();
      const error = new Error(data.error || 'A operação falhou (' + response.status + ').');
      error.status = response.status;
      throw error;
    }
    return data;
  }
  const mutate = (method, body) => request('/api/admin-publish', {method, headers:HEADERS, body:JSON.stringify(body)});

  const announce = () => document.dispatchEvent(new CustomEvent('gustavo:catalog-changed'));
  function set(change) {
    stamp++;
    state = {...(state || {projects:[],hidden:[],enabled:true}), ...change};
    announce();
    return state;
  }
  // force=false reuses what is already loaded; simultaneous calls share one request.
  function load(force = false) {
    if (inflight) return inflight;
    if (state && !force) return Promise.resolve(state);
    const started = stamp;
    inflight = (async () => {
      const [fixed, catalog] = await Promise.all([originals || request('/projetos.json'), request('/api/managed-projects')]);
      originals = Array.isArray(fixed) ? fixed : [];
      // A change saved while this read was on its way is newer than the answer.
      if (started !== stamp && state) return state;
      return set({
        projects:Array.isArray(catalog.projects) ? catalog.projects : [],
        hidden:Array.isArray(catalog.hidden) ? catalog.hidden : [],
        enabled:catalog.enabled !== false
      });
    })().finally(() => { inflight = null; });
    return inflight;
  }

  const slugOf = src => String(src || '').replace(/^videos\//,'').replace(/\.[^.]+$/,'');
  const qualityOf = project => {
    const Q = window.GustavoQuality;
    return Q.clean(project.quality) || window.GustavoQualityBaseline?.lookup(project.src) ||
      (Q.validScore(project.qualityScore) ? {overall:project.qualityScore} : null);
  };
  // The order visitors see, using the same scoring and ranking code as the home page.
  // candidate: a video being published or edited; replaceId: the saved project it stands for.
  function order(candidate, replaceId) {
    const hidden = new Set(state?.hidden || []);
    const Order = window.GustavoPortfolioOrder;
    const rows = (originals || []).filter(p => !hidden.has(p.src))
      .map(p => ({entry:p.src, quality:window.GustavoQualityBaseline?.lookup(slugOf(p.src))?.overall ?? null, pin:null}));
    for (const p of state?.projects || []) {
      if (hidden.has(p.src) || p.id === replaceId) continue;
      rows.push({entry:p.src, quality:qualityOf(p)?.overall ?? null, pin:Order.pinFor(p), publishedAt:p.publishedAt});
    }
    if (candidate) rows.push({entry:candidate, publishedAt:new Date().toISOString(), pin:null, ...candidate});
    return Order.rank(rows);
  }
  function placeOf(candidate, replaceId) {
    const list = order(candidate, replaceId);
    return {place:list.indexOf(candidate) + 1, total:list.length};
  }

  // Three sliders for the visual criteria. Returns {element, set, get}.
  let serial = 0;
  function scoreControls(onChange) {
    const element = document.createElement('div');
    element.className = 'qc-bars';
    const inputs = {}, prefix = 'qc-' + (++serial) + '-';
    for (const [key, name] of Object.entries(CRITERIA)) {
      const row = document.createElement('div'); row.className = 'qc-bar';
      const label = document.createElement('label'); label.textContent = name; label.htmlFor = prefix + key;
      const range = document.createElement('input');
      range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1'; range.id = prefix + key;
      const number = document.createElement('b');
      range.addEventListener('input', () => { number.textContent = range.value; onChange(get()); });
      row.append(label, range, number); element.append(row); inputs[key] = {range, number};
    }
    const get = () => Object.fromEntries(Object.entries(inputs).map(([key, {range}]) => [key, Number(range.value)]));
    const setValues = values => {
      for (const [key, {range, number}] of Object.entries(inputs)) {
        range.value = String(Number.isInteger(values?.[key]) ? values[key] : NEUTRAL);
        number.textContent = range.value;
      }
    };
    setValues();
    return {element, get, set:setValues};
  }

  window.GustavoAdmin = {HEADERS, NEUTRAL, request, mutate, load, set, order, placeOf, qualityOf, scoreControls, sessionExpired,
    get state() { return state; }, get originals() { return originals || []; }};
})();
