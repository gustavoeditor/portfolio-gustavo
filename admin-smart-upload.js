(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const drop = $('auto-drop');
  const A = window.GustavoAdmin;
  if (!drop || !A) return;
  const input = $('auto-file');
  const coverInput = $('auto-cover');
  const editor = $('auto-editor');
  const preview = $('auto-preview');
  const poster = $('auto-poster');
  const titleInput = $('auto-title-input');
  const aiRetry = $('auto-regenerate-title');
  const aiTitleStatus = $('auto-title-ai-status');
  const coverDialog = $('auto-cover-dialog');
  const coverVideo = $('auto-cover-video');
  const coverRange = $('auto-cover-range');
  const coverTime = $('auto-cover-time');
  const coverStatus = $('auto-cover-status');
  const coverConfirm = $('auto-cover-confirm');
  const publish = $('auto-publish');
  const cancel = $('auto-cancel');
  const progress = $('auto-progress');
  const feedback = $('auto-feedback');
  const setup = $('auto-setup');
  const managedList = $('auto-managed');

  let file = null;
  let posterFile = null;
  let customCover = false;
  let titleEdited = false;
  let descriptionEdited = false;
  let categoryEdited = false;
  let positionEdited = false;
  let scoreEdited = false;
  let quality = null;       // Always set while a video is selected: AI, your own marks or the neutral start.
  let scoreSource = 'neutral';
  let checks = [];
  let videoMeta = null;
  const Q = window.GustavoQuality;
  // Automatic quality control panel, filled as soon as a video is chosen.
  const qcPanel = document.createElement('section');
  qcPanel.className = 'qc-panel';
  qcPanel.id = 'auto-qc';
  qcPanel.hidden = true;
  qcPanel.setAttribute('aria-live','polite');
  $('auto-ranking-status').closest('.field').after(qcPanel);
  const qcHead = document.createElement('div'); qcHead.className = 'qc-head';
  const qcRing = document.createElement('div'); qcRing.className = 'qc-ring';
  const qcTitles = document.createElement('div');
  const qcKicker = document.createElement('small'); qcKicker.textContent = 'NOTA DO VÍDEO';
  const qcVerdict = document.createElement('strong');
  const qcSource = document.createElement('p'); qcSource.className = 'qc-source';
  qcTitles.append(qcKicker, qcVerdict, qcSource); qcHead.append(qcRing, qcTitles);
  const technicalRow = document.createElement('div'); technicalRow.className = 'qc-bar';
  const technicalName = document.createElement('span'); technicalName.textContent = 'Técnica (medida)';
  const technicalTrack = document.createElement('i');
  const technicalValue = document.createElement('b');
  technicalRow.append(technicalName, technicalTrack, technicalValue);
  const qcList = document.createElement('ul'); qcList.className = 'qc-checks';
  const sliders = A.scoreControls(values => {
    scoreEdited = true; scoreSource = 'manual';
    setQuality({...values, source:'manual', confidence:'alta'});
  });
  sliders.element.append(technicalRow);
  qcPanel.append(qcHead, sliders.element, qcList);

  function setQuality(parts) {
    quality = Q.clean({...parts, technical:Q.technical(videoMeta).score});
    paintScore();
  }
  function paintScore() {
    qcPanel.hidden = !quality;
    if (!quality) return;
    const tier = Q.tier(quality.overall);
    qcPanel.dataset.tier = tier.id;
    qcRing.style.setProperty('--qc', String(quality.overall));
    qcRing.textContent = String(quality.overall);
    qcVerdict.textContent = tier.label + ' · ' + quality.overall + '/100';
    qcSource.textContent = scoreSource === 'manual' ? 'Nota definida por você.'
      : scoreSource === 'ai' ? 'Sugestão da IA (confiança ' + (quality.confidence || 'baixa') + '). Arraste para ajustar.'
      : 'A IA não avaliou este vídeo. A nota começou no meio: arraste para dar a sua.';
    technicalTrack.style.setProperty('--v', String(quality.technical));
    technicalValue.textContent = String(quality.technical);
    qcList.replaceChildren(...checks.map(check => {
      const li = document.createElement('li');
      li.dataset.status = check.status;
      li.textContent = check.label + ': ' + check.detail;
      return li;
    }));
    paintPlace();
  }
  const rankingSelect=$('auto-ranking-mode');
  const rankingStatus=$('auto-ranking-status');
  const positionField=$('auto-position');
  const setRankingStatus=(message)=>{rankingStatus.textContent=message;};
  // The real place in the gallery, computed with the same ranking the home page uses.
  function paintPlace() {
    if (!file || !quality) return;
    const manual = rankingSelect.value === 'manual';
    const pin = manual ? Number(positionField.value) - 1 : null;
    if (manual && (!Number.isInteger(pin) || pin < 0 || pin > 149)) { setRankingStatus('Escolha uma posição de 1 a 150.'); return; }
    const {place, total} = A.placeOf({quality:quality.overall, pin});
    if (!manual) positionField.value = String(place);
    setRankingStatus(manual
      ? 'Posição fixa: fica em ' + place + 'º de ' + total + ', qualquer que seja a nota.'
      : 'Pela nota, este vídeo entra em ' + place + 'º de ' + total + '.');
  }
  positionField.addEventListener('input',()=>{positionEdited=true;rankingSelect.value='manual';paintPlace();});
  rankingSelect.addEventListener('change',()=>{positionEdited=rankingSelect.value==='manual';paintPlace();});
  let coverReady = false;
  let frames = [];
  let previewUrl = null;
  let storageReady = false;
  let analyzing = false;
  let uploading = false;
  let uploadMode = 'token';
  let pending = null;
  let uploadControl = null;
  let saving = false;
  const totalProjects = () => A.order().length;
  const validVideo = (f) => f && /\.(mp4|webm)$/i.test(f.name) && (!f.type || ['video/mp4','video/webm'].includes(f.type));
  const slug = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/\.[^.]+$/,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,56) || 'video';
  const tell = (message, error = false) => {
    feedback.textContent = message;
    feedback.dataset.error = String(error);
  };
  const syncPublish = () => {
    publish.disabled = !file || !posterFile || !storageReady || analyzing || uploading;
    publish.textContent = uploading ? 'Enviando…' : 'Publicar no site ↗';
    aiRetry.disabled = !file || analyzing || uploading;
    cancel.textContent = uploading ? 'Cancelar envio' : 'Cancelar seleção';
    cancel.disabled = saving;
    window.__gustavoUploading = uploading;
  };
  const releasePreview = () => {
    preview.pause();
    preview.removeAttribute('src');
    preview.load();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  };
  function clearSelection() {
    if (uploading) return;
    if (coverDialog.open) coverDialog.close();
    releasePreview();
    if (poster.src.startsWith('blob:')) URL.revokeObjectURL(poster.src);
    file = null;
    pending = null;
    analyzing = false;
    posterFile = null;
    customCover = false;
    titleEdited = descriptionEdited = categoryEdited = positionEdited = scoreEdited = false;
    scoreSource = 'neutral';
    quality = null;
    checks = [];
    videoMeta = null;
    qcPanel.hidden = true;
    rankingSelect.value='auto';
    setRankingStatus('Escolha um vídeo para ver em que lugar ele entra.');
    frames = [];
    aiTitleStatus.textContent = 'Aguardando vídeo.';
    aiTitleStatus.dataset.mode = '';
    editor.hidden = true;
    cancel.hidden = true;
    input.value = '';
    coverInput.value = '';
    poster.hidden = true;
    poster.removeAttribute('src');
    progress.hidden = true;
    progress.value = 0;
    syncPublish();
  }

  function brightness(ctx, canvas) {
    const {data} = ctx.getImageData(0,0,canvas.width,canvas.height);
    let sum = 0, count = 0;
    for (let i = 0; i < data.length; i += 64) { sum += data[i]*.21 + data[i+1]*.72 + data[i+2]*.07; count++; }
    return sum / count;
  }

  async function takeFrames(videoFile) {
    const source = URL.createObjectURL(videoFile);
    const element = document.createElement('video');
    element.muted = true;
    element.preload = 'auto';
    element.playsInline = true;
    const waitFor = (eventName, ms) => new Promise((resolve,reject) => {
      const timer = setTimeout(() => { cleanup(); reject(new Error('Tempo de leitura excedido.')); }, ms);
      const fail = () => { cleanup(); reject(new Error('O vídeo não pôde ser lido.')); };
      const success = () => { cleanup(); resolve(); };
      const cleanup = () => {
        clearTimeout(timer);
        element.removeEventListener(eventName, success);
        element.removeEventListener('error', fail);
      };
      element.addEventListener(eventName, success, {once:true});
      element.addEventListener('error', fail, {once:true});
    });
    const out = [];
    let thumbnail = null, thumbnailLight = -1;
    let metaWidth, metaHeight, metaDuration;
    try {
      const meta = waitFor('loadedmetadata',10000);
      element.src = source;
      await meta;
      if (!element.videoWidth || !element.videoHeight || !Number.isFinite(element.duration) || element.duration<=0) {
        throw new Error('Não foi possível identificar o vídeo.');
      }
      metaWidth = element.videoWidth; metaHeight = element.videoHeight; metaDuration = element.duration;
      const canvas = document.createElement('canvas');
      const scale=Math.min(560/element.videoWidth,560/element.videoHeight,1); // Only for AI analysis frames.
      canvas.width = Math.max(1,Math.round(element.videoWidth*scale));
      canvas.height = Math.max(1,Math.round(element.videoHeight*scale));
      const ctx = canvas.getContext('2d',{alpha:false,willReadFrequently:true});
      if (!ctx) throw new Error('Canvas indisponível.');
      // One undecodable timestamp should not throw away all successfully read
      // frames and silently force a filename-based title.
      for (const percentage of [.05,.16,.29,.43,.57,.71,.84,.95]) {
        const target = Math.min(element.duration*percentage,Math.max(0,element.duration-.001));
        try {
          if (Math.abs(element.currentTime-target)>.015) {
            const seeked = waitFor('seeked',6500);
            element.currentTime = target;
            await seeked;
          }
          ctx.drawImage(element,0,0,canvas.width,canvas.height);
          out.push(canvas.toDataURL('image/jpeg',.54));
          // Fades often leave the first frame black: keep looking until a frame with light.
          const light = brightness(ctx,canvas);
          if (!thumbnail || (thumbnailLight < 24 && light > thumbnailLight + 6)) {
            const cover=document.createElement('canvas');
            const coverScale=Math.min(1,2560/element.videoWidth,1440/element.videoHeight);
            cover.width=Math.max(1,Math.round(element.videoWidth*coverScale));cover.height=Math.max(1,Math.round(element.videoHeight*coverScale));
            const coverCtx=cover.getContext('2d',{alpha:false});coverCtx.drawImage(element,0,0,cover.width,cover.height);
            let blob=await new Promise(resolve=>cover.toBlob(resolve,'image/webp',.92));
            if(!blob||blob.type!=='image/webp')blob=await new Promise(resolve=>cover.toBlob(resolve,'image/jpeg',.92));
            if(blob&&blob.size<=8*1024*1024){thumbnail=blob;thumbnailLight=light;}
          }
        } catch (_) {
          // Keep other frames available to the visual model.
          if (!out.length && percentage >= .57) break;
        }
      }
      if (!out.length) throw new Error('Nenhum quadro do vídeo pôde ser lido.');
    } finally {
      element.removeAttribute('src');
      element.load();
      URL.revokeObjectURL(source);
    }
    return {frames:out,thumbnail,meta:{width:metaWidth,height:metaHeight,duration:metaDuration}};
  }

  // A capa selecionada permanece local até o usuário clicar em Publicar.
  function setCover(blob, manual) {
    if (!blob) return false;
    if (poster.src.startsWith('blob:')) URL.revokeObjectURL(poster.src);
    posterFile = blob;
    customCover = manual;
    if (pending) pending.cover = null;
    poster.src = URL.createObjectURL(blob);
    poster.hidden = false;
    syncPublish();
    return true;
  }

  function formatFrameTime(seconds) {
    const value = Number.isFinite(seconds) ? Math.max(0,seconds) : 0;
    const minutes = Math.floor(value / 60);
    const whole = Math.floor(value % 60);
    const fraction = Math.floor((value % 1) * 100);
    return String(minutes).padStart(2,'0') + ':' +
      String(whole).padStart(2,'0') + '.' + String(fraction).padStart(2,'0');
  }
  const displayFrameTime = () => {
    coverTime.textContent = formatFrameTime(Number(coverRange.value)) + ' / ' +
      formatFrameTime(coverVideo.duration);
  };
  function closeCoverPicker() {
    if (coverDialog.open) coverDialog.close();
  }
  function resetCoverPicker() {
    coverReady = false;
    coverConfirm.disabled = true;
    coverRange.disabled = true;
    coverVideo.pause();
    coverVideo.removeAttribute('src');
    coverVideo.load();
  }
  $('auto-pick-frame').addEventListener('click', () => {
    if (!file || !previewUrl || uploading) return;
    coverReady = false;
    coverConfirm.disabled = true;
    coverRange.disabled = true;
    coverRange.value = '0';
    coverTime.textContent = '00:00.00 / 00:00.00';
    coverStatus.textContent = 'Preparando frames do vídeo...';
    coverDialog.showModal();
    coverVideo.src = previewUrl;
    coverVideo.load();
  });
  coverVideo.addEventListener('loadedmetadata', () => {
    if (!coverDialog.open) return;
    const duration = coverVideo.duration;
    if (!Number.isFinite(duration) || duration <= 0 || !coverVideo.videoWidth) {
      coverStatus.textContent = 'Não foi possível ler a timeline deste vídeo. Envie uma imagem pronta.';
      return;
    }
    coverRange.max = String(duration);
    coverRange.value = String(Math.min(duration * .05, Math.max(0,duration - .001)));
    coverRange.disabled = false;
    displayFrameTime();
    coverStatus.textContent = 'Deslize para encontrar o melhor momento.';
    coverConfirm.disabled = true;
    try { coverVideo.currentTime = Number(coverRange.value); }
    catch (_) { coverStatus.textContent = 'Este momento não pôde ser exibido.'; }
  });
  const readyFrame = () => {
    if (!coverDialog.open) return;
    coverReady = coverVideo.readyState >= 2 && !coverVideo.seeking &&
      coverVideo.videoWidth > 0 && coverVideo.videoHeight > 0;
    coverConfirm.disabled = !coverReady;
    if (coverReady) {
      coverRange.value = String(coverVideo.currentTime);
      displayFrameTime();
      coverStatus.textContent = 'Frame carregado. Clique em “Usar este frame como capa”.';
    }
  };
  coverVideo.addEventListener('seeked',readyFrame);
  coverVideo.addEventListener('loadeddata',readyFrame);
  coverVideo.addEventListener('error', () => {
    if (!coverDialog.open) return;
    coverReady = false;
    coverConfirm.disabled = true;
    coverStatus.textContent = 'Não foi possível visualizar o vídeo. Use “Enviar imagem”.';
  });
  coverRange.addEventListener('input', () => {
    if (coverRange.disabled || !coverDialog.open) return;
    coverReady = false;
    coverConfirm.disabled = true;
    coverStatus.textContent = 'Carregando frame...';
    displayFrameTime();
    try { coverVideo.currentTime = Number(coverRange.value); }
    catch (_) { coverStatus.textContent = 'Não foi possível acessar esse frame.'; }
  });
  coverConfirm.addEventListener('click', async () => {
    if (!coverReady || !file || uploading || !coverDialog.open ||
        coverVideo.readyState < 2 || coverVideo.seeking) return;
    const selectedVideo = file;
    coverConfirm.disabled = true;
    coverStatus.textContent = 'Criando thumbnail a partir do frame selecionado...';
    try {
      const w = coverVideo.videoWidth, h = coverVideo.videoHeight;
      if (!w || !h) throw new Error('Frame não disponível.');
      const scale = Math.min(2560 / w, 1440 / h, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(w * scale));
      canvas.height = Math.max(1,Math.round(h * scale));
      const ctx = canvas.getContext('2d',{alpha:false});
      if (!ctx) throw new Error('Canvas indisponível.');
      ctx.drawImage(coverVideo,0,0,canvas.width,canvas.height);
      let blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.96));
      if (!blob || blob.type !== 'image/webp') {
        blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.96));
      }
      if (!blob || blob.size > 8*1024*1024) throw new Error('A thumbnail excede 8 MB.');
      // Closing or replacing a video during encoding must not modify its thumbnail.
      if (file !== selectedVideo || !coverDialog.open) return;
      const selectedTime = coverVideo.currentTime;
      setCover(blob,true);
      closeCoverPicker();
      tell('Thumbnail escolhida no tempo ' + formatFrameTime(selectedTime) +
        '. Revise o título e publique quando quiser.');
    } catch (error) {
      coverStatus.textContent = error.message || 'Não foi possível criar a capa deste frame.';
      coverConfirm.disabled = !coverReady;
    }
  });
  $('auto-cover-close').addEventListener('click',closeCoverPicker);
  $('auto-cover-cancel').addEventListener('click',closeCoverPicker);
  coverDialog.addEventListener('close',resetCoverPicker);
  // An editor can correct the automatic title while analysis continues.
  titleInput.addEventListener('input', () => { titleEdited = true; });
  $('auto-description').addEventListener('input', () => { descriptionEdited = true; });
  $('auto-category').addEventListener('change', () => { categoryEdited = true; });

  async function chooseFile(chosen) {
    if (uploading) { tell('Espere o envio atual terminar ou cancele antes de escolher outro vídeo.',true); return; }
    if (!validVideo(chosen)) { tell('Selecione um arquivo MP4 ou WebM.',true); return; }
    if (chosen.size > 250*1024*1024) { tell('O tamanho máximo por vídeo é 250 MB.',true); return; }
    clearSelection();
    file = chosen;
    pending = {id:crypto.randomUUID(),base:slug(chosen.name)+'-'+Date.now().toString(36),video:null,cover:null};
    previewUrl = URL.createObjectURL(file);
    preview.src = previewUrl;
    preview.muted = true;
    editor.hidden = false;
    cancel.hidden = false;
    titleInput.value = chosen.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').slice(0,90);
    $('auto-category').value = 'cinematics';
    $('auto-description').value = '';
    $('auto-reason').textContent = 'Extraindo quadros para analisar visualmente o vídeo...';
    aiTitleStatus.textContent = 'Preparando imagens do vídeo...';
    aiTitleStatus.dataset.mode = '';
    tell('Extraindo quadros para a capa e o título automático...');
    analyzing = true;
    syncPublish();
    try {
      const samples = await takeFrames(chosen);
      if (file !== chosen) return;
      frames = samples.frames;
      videoMeta = {...samples.meta, bytes:chosen.size};
      if (!customCover) setCover(samples.thumbnail, false);
    } catch (_) {
      if (file !== chosen) return;
      tell('Não foi possível extrair quadros automaticamente. Você pode enviar uma capa e verificar a compatibilidade do vídeo.',true);
    }
    if (file !== chosen) return;
    if (!videoMeta) videoMeta = {bytes:chosen.size};
    checks = Q.technical(videoMeta).checks;
    sliders.set();
    setQuality({...sliders.get(), confidence:'baixa'});
    qcSource.textContent = 'Aguardando a análise da IA…';
    await requestAnalysis(chosen);
  }

  async function requestAnalysis(chosen) {
    if (uploading || !chosen || file !== chosen) return;
    analyzing = true;
    syncPublish();
    aiTitleStatus.textContent = 'Analisando o conteúdo visual...';
    aiTitleStatus.dataset.mode = '';
    try {
      const result = await A.request('/api/admin-analyze',{
        method:'POST',headers:A.HEADERS,
        body:JSON.stringify({name:chosen.name,frames,total:totalProjects(),meta:videoMeta})
      });
      if (file !== chosen) return;
      if (Array.isArray(result.technicalChecks)) checks = result.technicalChecks;
      // The file name already tells the category in many cases, even without the AI.
      if (!categoryEdited && ['cs2','cinematics','motion','youtube','outros'].includes(result.category))
        $('auto-category').value = result.category;
      if (result.source === 'ai') {
        if (!titleEdited && result.title) titleInput.value = result.title;
        if (!descriptionEdited) $('auto-description').value = result.description || '';
        const suggested = Q.clean(result.quality);
        if (suggested && !scoreEdited) {
          scoreSource = 'ai';
          sliders.set(suggested);
          setQuality(suggested);
        } else paintScore();
        aiTitleStatus.textContent = titleEdited ? 'Título gerado. Sua edição foi preservada.' : 'Título criado pela IA visual ✓';
        aiTitleStatus.dataset.mode = 'success';
        $('auto-reason').textContent = 'Análise por IA de até 8 quadros: ' +
          (result.explanation || 'Revise o título antes de publicar.');
        tell(storageReady ? 'Título criado pela IA. Revise e publique.' : 'Título criado pela IA. Falta habilitar o armazenamento para publicar.');
      } else {
        paintScore();
        const reason = result.explanation || 'A IA não conseguiu analisar este vídeo.';
        aiTitleStatus.textContent = 'IA não gerou título.';
        aiTitleStatus.dataset.mode = 'error';
        $('auto-reason').textContent = reason;
        tell('A IA não respondeu, mas dá para publicar normalmente: confira título, categoria e nota.');
      }
    } catch (error) {
      if (file !== chosen) return;
      paintScore();
      const message = error?.message || 'Erro de conexão ao analisar o vídeo.';
      aiTitleStatus.textContent = 'Falha ao gerar título por IA.';
      aiTitleStatus.dataset.mode = 'error';
      $('auto-reason').textContent = message;
      tell(message,true);
    } finally {
      if (file === chosen) { analyzing = false; syncPublish(); }
    }
  }
  aiRetry.addEventListener('click', () => {
    if (!file || uploading || analyzing) return;
    // A retry is an explicit request to replace the current fallback title, but
    // typing while AI works still takes precedence over the eventual response.
    titleEdited = false;
    requestAnalysis(file);
  });

  // The storage library answers in English; explain what happened and what to do.
  function uploadError(error) {
    const text = String(error?.message || '');
    if (/client token|presigned|retrieve/i.test(text)) return 'O site não autorizou o envio. Entre de novo no painel e tente outra vez; o vídeo continua selecionado.';
    if (/dynamically imported module|Failed to fetch|NetworkError|Load failed|request was/i.test(text)) return 'A conexão caiu durante o envio. Clique em Publicar para tentar de novo; o que já foi enviado é reaproveitado.';
    return text || 'Não foi possível publicar. Tente novamente.';
  }

  async function uploadAndPublish() {
    if (publish.disabled || !file || !posterFile) return;
    const title = titleInput.value.trim();
    const category = $('auto-category').value;
    const rankingMode = rankingSelect.value === 'manual' ? 'manual' : 'auto';
    const position = Number(positionField.value)-1;
    if (!title || title.length>90 || !Number.isInteger(position) || position<0 || position>149) {
      tell('Revise título e posição da galeria.',true); return;
    }
    uploading = true;
    progress.hidden = false;
    progress.value = 0;
    syncPublish();
    const selected = file;
    uploadControl = new AbortController();
    const abortSignal = uploadControl.signal;
    try {
      tell('Conectando ao armazenamento protegido...');
      await A.request('/api/admin-config'); // An expired session is noticed before sending a large file.
      const client = await import('/vendor/blob-client.js?v=2.8.2');
      const upload = uploadMode === 'oidc' ? client.uploadPresigned : client.upload;
      const base = pending.base;
      const ext = /\.webm$/i.test(selected.name) ? 'webm' : 'mp4';
      const uploadedVideo = pending.video || await upload('gustavo/videos/'+base+'.'+ext,selected,{
        access:'public',handleUploadUrl:'/api/admin-upload',abortSignal,
        contentType:ext==='webm'?'video/webm':'video/mp4',
        multipart:selected.size > 90*1024*1024,
        onUploadProgress:({percentage}) => {
          progress.value = Math.round(percentage*.90);
          tell('Enviando o vídeo… '+Math.round(percentage)+'%');
        }
      });
      pending.video=uploadedVideo;
      tell('Vídeo enviado. Publicando a capa...');
      const coverExt = posterFile.type === 'image/webp' ? 'webp' : posterFile.type === 'image/png' ? 'png' : 'jpg';
      const uploadedCover = pending.cover || await upload('gustavo/capas/'+base+'.'+coverExt,posterFile,{
        access:'public',handleUploadUrl:'/api/admin-upload',abortSignal,
        contentType:posterFile.type,
        onUploadProgress:({percentage}) => {progress.value = 90+Math.round(percentage*.1);}
      });
      pending.cover=uploadedCover;
      if (abortSignal.aborted) throw new DOMException('Cancelado','AbortError');
      saving = true;
      syncPublish();
      tell('Salvando o projeto na galeria...');
      const published = await A.mutate('POST',{
        uploadId:pending.id,title,category,position,quality,rankingMode,src:uploadedVideo.url,poster:uploadedCover.url,
        description:$('auto-description').value.trim()
      });
      const {place,total} = A.placeOf({quality:quality?.overall ?? null,pin:rankingMode==='manual'?position:null});
      const ladderNote = published.renditions==='started'
        ? ' As versões mais leves (144p, 240p…) já estão sendo geradas e ficam prontas em alguns minutos.'
        : ' As versões mais leves (144p, 240p…) são geradas sozinhas nas próximas horas; até lá toca o arquivo original.';
      progress.value = 100;
      uploading = false;
      saving = false;
      clearSelection();
      A.set({projects:published.projects});
      tell('Publicado! Entrou em '+place+'º de '+total+' na galeria.'+ladderNote);
    } catch(error) {
      if (abortSignal.aborted) { progress.hidden = true; progress.value = 0; tell('Envio cancelado. O vídeo continua selecionado se quiser tentar de novo.'); }
      else tell(uploadError(error),true);
    } finally {
      uploading = false;
      saving = false;
      uploadControl = null;
      syncPublish();
    }
  }

  const CATEGORY_NAMES = {cs2:'CS2',cinematics:'Cinematics',motion:'Motion design',youtube:'YouTube',outros:'Outros'};
  function renderManaged(items) {
    managedList.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Nenhum vídeo enviado por aqui ainda.';
      managedList.append(empty);
      return;
    }
    const ranked = A.order();
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'managed-line';
      const text = document.createElement('div');
      const title = document.createElement('b');
      title.textContent = item.title || 'Projeto';
      const meta = document.createElement('span');
      const score = A.qualityOf(item)?.overall;
      const off = (A.state.hidden || []).includes(item.src);
      const place = ranked.indexOf(item.src) + 1;
      meta.textContent = (CATEGORY_NAMES[item.category] || 'Outros') + ' · ' + (off ? 'fora do ar' : place + 'º na galeria') +
        (score === undefined ? ' · sem nota' : ' · nota ' + score + '/100') +
        (window.GustavoPortfolioOrder.pinFor(item) === null ? '' : ' · posição fixa');
      text.append(title,meta);
      const remove = document.createElement('button');
      remove.className = 'btn danger';
      remove.type = 'button';
      remove.textContent = 'Excluir';
      remove.setAttribute('aria-label','Excluir da galeria: ' + (item.title || 'projeto'));
      remove.addEventListener('click', async () => {
        if (!confirm('Excluir “' + (item.title || 'este projeto') + '” da galeria?\n\nEle sai da lista de vez e, para voltar, você teria que enviar de novo. Para só esconder por um tempo, use “Retirar do site” na lista de baixo.')) return;
        remove.disabled = true;
        try {
          const result = await A.mutate('DELETE',{id:item.id});
          A.set({projects:result.projects,hidden:result.hidden});
          tell('Vídeo excluído da galeria. O arquivo continua no armazenamento.');
        } catch (e) { tell(e.message,true); remove.disabled = false; }
      });
      const copy = document.createElement('button');
      copy.className = 'btn';
      copy.type = 'button';
      copy.textContent = 'Copiar link do vídeo';
      copy.addEventListener('click', async () => {
        const url = String(item.src||'');
        let validLink = false;
        try {
          const parsed = new URL(url);
          validLink = parsed.protocol === 'https:' &&
            parsed.hostname.endsWith('.public.blob.vercel-storage.com') &&
            parsed.hostname.length > '.public.blob.vercel-storage.com'.length &&
            !parsed.username && !parsed.password && !parsed.port;
        } catch (_) { /* Malformed or unsupported URL. */ }
        if (!validLink) {
          tell('Este vídeo ainda não possui um link público válido.', true); return;
        }
        try {
          await navigator.clipboard.writeText(url);
          tell('Link de “'+(item.title||'vídeo')+'” copiado.');
        } catch (_) {
          window.prompt('Copie o link do vídeo:',url);
        }
      });
      const edit = document.createElement('button');
      edit.className = 'btn';
      edit.type = 'button';
      edit.textContent = 'Editar';
      edit.setAttribute('aria-label','Editar: ' + (item.title || 'projeto'));
      edit.addEventListener('click', () => A.edit(item));
      const buttons = document.createElement('div');
      buttons.className = 'item-actions';
      buttons.append(edit,copy,remove);
      row.append(text,buttons);
      managedList.append(row);
    }
  }

  document.addEventListener('gustavo:catalog-changed', () => { renderManaged(A.state.projects); paintPlace(); });
  document.addEventListener('gustavo:session-restored', () => { tell('Sessão renovada. Pode continuar.'); initialize(); });

  async function initialize() {
    A.load().catch(() => { if (!A.state) {
      const note = document.createElement('div');
      note.className = 'empty';
      note.textContent = 'Não foi possível carregar os vídeos agora. Use “Atualizar lista” para tentar de novo.';
      managedList.replaceChildren(note);
    } });
    try {
      const config = await A.request('/api/admin-config');
      storageReady = Boolean(config.storageReady);
      uploadMode = config.uploadMode || 'token';
      setup.hidden = storageReady && Boolean(config.visualAIConfigured);
      setup.textContent = (storageReady ? 'Armazenamento conectado. ' : 'Publicação desativada: conecte o armazenamento do portfólio na Vercel. ') +
        (config.visualAIConfigured ? '' : config.visualAIOidcPotential
          ? 'A IA de título e nota é testada quando você escolhe um vídeo. Se ela não responder, você preenche e publica do mesmo jeito.'
          : 'A IA de título e nota não está configurada. Você preenche e publica do mesmo jeito.');
    } catch(e) {
      storageReady=false;
      setup.hidden=false;
      setup.textContent='Não foi possível verificar a configuração do painel. ' + e.message;
    }
    syncPublish();
  }

  // Current admin HTML has a native file-input label and captures file drops inline.
  // Legacy cached HTML still uses the original handlers as a compatibility fallback.
  if (window.__gustavoAdminDrop && typeof window.__gustavoAdminDrop.register === 'function') {
    window.__gustavoAdminDrop.register(chooseFile);
  } else {
    drop.addEventListener('click',()=>input.click());
    drop.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();input.click();}
    });
    drop.addEventListener('dragenter',event=>{event.preventDefault();drop.classList.add('dragover');});
    drop.addEventListener('dragover',event=>{event.preventDefault();event.dataTransfer.dropEffect='copy';drop.classList.add('dragover');});
    drop.addEventListener('dragleave',event=>{if(!drop.contains(event.relatedTarget))drop.classList.remove('dragover');});
    drop.addEventListener('drop',event=>{
      event.preventDefault();
      drop.classList.remove('dragover');
      const chosen = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (chosen) chooseFile(chosen);
    });
    input.addEventListener('change',()=>{if(input.files && input.files[0])chooseFile(input.files[0]);});
    const hasFiles=event=>Array.from(event.dataTransfer?.types || []).includes('Files');
    document.addEventListener('dragover',event=>{if(hasFiles(event))event.preventDefault();});
    document.addEventListener('drop',event=>{
      if (!hasFiles(event) || event.defaultPrevented) return;
      event.preventDefault();
      const chosen=event.dataTransfer?.files?.[0];
      if(chosen){chooseFile(chosen);drop.scrollIntoView({behavior:'smooth',block:'center'});}
    });
  }
  window.addEventListener('beforeunload',event=>{if(uploading&&!window.__gustavoLeaving){event.preventDefault();event.returnValue='';}});
  $('auto-change-cover').addEventListener('click',()=>coverInput.click());
  coverInput.addEventListener('change',()=>{
    if(uploading)return;
    const picked=coverInput.files && coverInput.files[0];
    coverInput.value=''; // The same image can be chosen again.
    if(!picked)return;
    if(!['image/webp','image/jpeg','image/png'].includes(picked.type)||picked.size>8*1024*1024){
      tell('Escolha uma capa WebP, JPG ou PNG de até 8 MB.',true);return;
    }
    setCover(picked,true);
    tell('Imagem de capa personalizada. Revise e publique.');
  });
  cancel.addEventListener('click',()=>{
    if(saving)return;
    if(uploading){uploadControl?.abort();return;}
    clearSelection();
    tell('Seleção cancelada.');
  });
  publish.addEventListener('click',uploadAndPublish);
  initialize();
})();
