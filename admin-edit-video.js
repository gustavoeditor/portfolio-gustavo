/* Admin: edit a published upload (title, category, description, score and position)
   without deleting and sending the video again. */
(() => {
  'use strict';
  const A = window.GustavoAdmin, Q = window.GustavoQuality;
  if (!A || !Q) return;
  const make = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
  const field = (id, text, control) => { control.id = id; return make('div', {className:'field'}, make('label', {htmlFor:id, textContent:text}), control); };
  let current = null, quality = null, saving = false;

  const title = make('input', {type:'text', maxLength:90, required:true});
  const category = make('select');
  for (const [value, text] of [['cs2','CS2'],['cinematics','Cinematics'],['motion','Motion design'],['youtube','YouTube'],['outros','Outros']]) category.append(make('option', {value, textContent:text}));
  const description = make('textarea', {maxLength:220});
  const mode = make('select');
  mode.append(make('option', {value:'auto', textContent:'Automática, pela nota'}), make('option', {value:'manual', textContent:'Fixar numa posição'}));
  const position = make('input', {type:'number', min:'1', max:'150', step:'1'});
  const place = make('p', {className:'hint'});
  place.setAttribute('role','status');
  const sliders = A.scoreControls(values => {
    quality = Q.clean({...values, technical:quality?.technical, source:'manual', confidence:'alta'});
    refresh();
  });
  const status = make('p', {className:'cover-status'});
  status.setAttribute('role','status');
  const save = make('button', {type:'submit', className:'btn primary', textContent:'Salvar alterações'});
  const cancel = make('button', {type:'button', className:'btn', textContent:'Cancelar'});
  const positionField = field('edit-position','Posição (1 = primeiro)',position);
  const form = make('form', {className:'edit-form', noValidate:true},
    field('edit-title','Título',title), field('edit-category','Categoria',category), field('edit-description','Descrição',description),
    make('div', {className:'field'}, make('span', {className:'field-label', textContent:'Nota do vídeo'}), sliders.element),
    field('edit-mode','Ordem na galeria',mode), positionField, place, status,
    make('div', {className:'cover-dialog-actions'}, cancel, save));
  const heading = make('h2', {id:'edit-heading', textContent:'Editar vídeo'});
  const dialog = make('dialog', {className:'cover-dialog edit-dialog'}, heading, form);
  dialog.setAttribute('aria-labelledby','edit-heading');
  document.body.append(dialog);

  const pin = () => mode.value === 'manual' ? Number(position.value) - 1 : null;
  function refresh() {
    positionField.hidden = mode.value !== 'manual';
    const fixed = pin();
    if (fixed !== null && (!Number.isInteger(fixed) || fixed < 0 || fixed > 149)) { place.textContent = 'Escolha uma posição de 1 a 150.'; return; }
    const preview = {quality:quality?.overall ?? null, pin:fixed, publishedAt:current?.publishedAt};
    const {place:n, total} = A.placeOf(preview, current?.id);
    place.textContent = (quality ? 'Nota ' + quality.overall + '/100 (' + Q.tier(quality.overall).label + '). ' : 'Sem nota. ') + 'Fica em ' + n + 'º de ' + total + '.';
  }
  function open(project) {
    current = project;
    quality = A.qualityOf(project);
    if (quality && !('production' in quality)) quality = null;
    title.value = project.title || '';
    category.value = project.category || 'outros';
    description.value = project.description || '';
    const fixed = window.GustavoPortfolioOrder.pinFor(project);
    mode.value = fixed === null ? 'auto' : 'manual';
    position.value = String((fixed ?? A.placeOf({quality:quality?.overall ?? null, pin:null, publishedAt:project.publishedAt}, project.id).place - 1) + 1);
    sliders.set(quality);
    status.textContent = '';
    refresh();
    dialog.showModal();
  }
  mode.addEventListener('change', refresh);
  position.addEventListener('input', refresh);
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving || !current) return;
    const fixed = pin();
    if (!title.value.trim()) { status.textContent = 'Escreva um título.'; title.focus(); return; }
    if (fixed !== null && (!Number.isInteger(fixed) || fixed < 0 || fixed > 149)) { status.textContent = 'Escolha uma posição de 1 a 150.'; position.focus(); return; }
    saving = save.disabled = cancel.disabled = true;
    status.textContent = 'Salvando…';
    try {
      const result = await A.mutate('PATCH', {id:current.id, title:title.value.trim(), category:category.value, description:description.value.trim(), quality, pin:fixed});
      A.set({projects:result.projects});
      dialog.close();
    } catch (error) { status.textContent = error.message; }
    finally { saving = save.disabled = cancel.disabled = false; }
  });
  window.GustavoAdmin.edit = open;
})();
