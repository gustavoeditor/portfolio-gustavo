const {BlobPreconditionFailedError} = require('@vercel/blob');
const { validMutation, privateHeaders, parseJsonBody } = require('../lib/admin-session');
const { hasStore, readSnapshot, writeManaged, cleanProject, validUploadedUrl, validHiddenKey } = require('../lib/managed-projects');
const { requestRenditions } = require('../lib/rendition-trigger');
module.exports = async function handler(req, res) {
  privateHeaders(res);
  if (!['POST','DELETE','PATCH'].includes(req.method)) { res.setHeader('Allow','POST, DELETE, PATCH'); return res.status(405).end(); }
  if (!validMutation(req)) return res.status(403).json({error:'Acesso negado ou sessão expirada.'});
  if (!hasStore()) return res.status(503).json({error:'Conecte o Vercel Blob ao projeto antes de publicar.'});
  let body;
  try { body = parseJsonBody(req); } catch (_) { return res.status(400).json({error:'Dados inválidos.'}); }
  // Another tab may save the catalog first. Read it again and repeat the change instead of failing.
  for (let attempt = 1; ; attempt++) {
    try { return await change(req, res, body); }
    catch (error) {
      const conflict = error instanceof BlobPreconditionFailedError || /already exists|catálogo mudou/i.test(error.message);
      if (conflict && attempt < 3) { await new Promise(resolve=>setTimeout(resolve,150*attempt)); continue; }
      if (conflict) return res.status(409).json({error:'A galeria está sendo alterada em outra aba. Espere alguns segundos e tente de novo; nada do que você enviou se perdeu.'});
      console.error('admin publish error',error.message);
      return res.status(500).json({error:'Não foi possível atualizar a galeria. Tente novamente.'});
    }
  }
};
async function change(req, res, body) {
  const snapshot = await readSnapshot();
  const projects = snapshot.projects;
  // PATCH: take a video off the site (hidden:true) or put it back (hidden:false). Files are kept.
  if (req.method === 'PATCH') {
    // With an id: edit title, category, description, score and order of an upload.
    if (body.id !== undefined) {
      const index = projects.findIndex(p=>p.id===body.id);
      if (index < 0) return res.status(404).json({error:'Projeto não encontrado.'});
      const current = projects[index];
      const pinned = body.pin !== null && body.pin !== undefined;
      let edited;
      try {
        edited = cleanProject({...current, title:body.title, category:body.category, description:body.description,
          quality:body.quality, qualityScore:body.quality ? undefined : current.qualityScore,
          position:pinned ? body.pin : Number.isInteger(current.position) ? current.position : 0,
          rankingMode:pinned ? 'manual' : 'auto', orderSet:true});
      } catch (_) { return res.status(422).json({error:'Revise título, categoria e posição.'}); }
      const next = projects.map((p,i)=>i===index ? {...edited,id:current.id,publishedAt:current.publishedAt} : p);
      await writeManaged(next, snapshot);
      return res.status(200).json({ok:true,project:next[index],projects:next});
    }
    const key = String(body.key || '');
    if (!validHiddenKey(key) || typeof body.hidden !== 'boolean') return res.status(400).json({error:'Vídeo inválido.'});
    const hidden = new Set(snapshot.hidden || []);
    if (body.hidden) hidden.add(key); else hidden.delete(key);
    await writeManaged(projects, snapshot, [...hidden]);
    // A video put back on the site gets its qualities checked too.
    const renditions = body.hidden ? undefined : await requestRenditions('unhide');
    return res.status(200).json({ok:true,hidden:[...hidden],renditions});
  }
  if (req.method === 'DELETE') {
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(400).json({error:'Identificador inválido.'});
    const next = projects.filter(p=>p.id!==id);
    if (next.length===projects.length) return res.status(404).json({error:'Projeto não encontrado.'});
    // Forget the "off the site" mark of a deleted project, so the list does not grow forever.
    const gone = projects.find(p=>p.id===id).src;
    const hidden = (snapshot.hidden||[]).filter(key=>key!==gone);
    await writeManaged(next,snapshot,hidden);
    return res.status(200).json({ok:true,projects:next,hidden});
  }
  const uploadId = String(body.uploadId || '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uploadId)) return res.status(400).json({error:'Identificador de envio inválido.'});
  const existing=projects.find(p=>p.id===uploadId);
  if (existing) return res.status(200).json({ok:true,project:existing,projects});
  if (projects.length >= 100) return res.status(409).json({error:'Limite de projetos atingido.'});
  let project;
  try {project=cleanProject(body);} catch (_) {return res.status(422).json({error:'Revise título, categoria e posição.'});}
  if (!await validUploadedUrl(project.src,'videos') || !await validUploadedUrl(project.poster,'capas')) {
    return res.status(422).json({error:'Vídeo ou capa não pertence ao armazenamento deste portfólio.'});
  }
  project.id = uploadId;
  project.publishedAt = new Date().toISOString();
  const next = [...projects,project];
  await writeManaged(next,snapshot);
  // 144p → 2160p versions are encoded by GitHub Actions; start it now instead of waiting.
  const renditions = await requestRenditions('new-upload');
  return res.status(201).json({ok:true,project,projects:next,renditions});
}
