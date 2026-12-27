/* Admin: every video on the public site (originals + panel uploads) with a reversible
   "Retirar do site" / "Voltar ao site" switch. Files are never deleted here. */
(() => {
  'use strict';
  const list = document.getElementById('site-videos-list');
  const count = document.getElementById('site-videos-count');
  const reload = document.getElementById('site-videos-reload');
  const A = window.GustavoAdmin;
  if (!list || !A) return;
  const labels = {cs2:'CS2',motion:'Motion design',cinematics:'Cinematics',youtube:'YouTube',outros:'Outros'};
  let busy = false;

  const message = (text, error) => {
    const note = document.createElement('div');
    note.className = 'empty';
    note.textContent = text;
    if (error) note.dataset.mode = 'error';
    list.replaceChildren(note);
  };
  function paint() {
    const {projects, hidden, enabled} = A.state;
    const items = [
      ...A.originals.map(p => ({key:p.src, title:p.title, category:p.category, origin:'Original'})),
      ...projects.map(p => ({key:p.src, title:p.title, category:p.category, origin:'Enviado pelo painel'}))
    ].filter(v => v.key && v.title);
    render(items, new Set(hidden), enabled);
  }
  async function load(force) {
    if (reload) reload.disabled = true;
    try { await A.load(force); }
    catch (_) {
      // Never show a list built from a failed read: it would say that hidden videos are live.
      count.textContent = 'Lista indisponível';
      message('Não foi possível carregar a lista de vídeos. Clique em “Atualizar lista” para tentar de novo.', true);
    } finally { if (reload) reload.disabled = false; }
  }
  function render(items, hidden, storeReady) {
    const off = items.filter(v => hidden.has(v.key)).length;
    count.textContent = items.length + ' vídeos · ' + (items.length - off) + ' no ar' + (off ? ' · ' + off + ' fora do ar' : '');
    if (!items.length) return message('Nenhum vídeo encontrado.');
    list.replaceChildren(...items.map(video => {
      const isHidden = hidden.has(video.key);
      const item = document.createElement('article');
      item.className = 'item site-video' + (isHidden ? ' is-hidden' : '');
      const details = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = video.title;
      const meta = document.createElement('div');
      meta.className = 'item-meta';
      meta.textContent = (labels[video.category] || 'Outros') + ' · ' + video.origin;
      const status = document.createElement('span');
      status.className = 'site-video-status';
      status.textContent = isHidden ? 'Fora do ar' : 'No ar';
      details.append(title, meta, status);
      const actions = document.createElement('div');
      actions.className = 'item-actions';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn' + (isHidden ? ' primary' : ' danger');
      button.textContent = isHidden ? 'Voltar ao site' : 'Retirar do site';
      button.setAttribute('aria-label', button.textContent + ': ' + video.title);
      button.disabled = !storeReady;
      button.addEventListener('click', () => toggle(video, !isHidden, button));
      actions.append(button);
      item.append(details, actions);
      return item;
    }));
  }
  async function toggle(video, hide, button) {
    if (busy) return;
    if (hide && !confirm('Retirar "' + video.title + '" do site?\n\nO vídeo some da galeria, dos destaques e do carrossel para todos. O arquivo não é apagado e você pode voltar com ele quando quiser.')) return;
    busy = true;
    button.disabled = true;
    button.textContent = hide ? 'Retirando…' : 'Voltando…';
    try {
      const data = await A.mutate('PATCH',{key:video.key,hidden:hide});
      busy = false;
      A.set({hidden:data.hidden});
    } catch (error) {
      alert(error.message || 'Não foi possível atualizar o site. Confira sua sessão e tente novamente.');
      busy = false;
      paint();
    }
  }
  reload?.addEventListener('click', () => load(true));
  // Keep in sync when a video is published or deleted in the upload panel.
  document.addEventListener('gustavo:catalog-changed', paint);
  load();
})();
