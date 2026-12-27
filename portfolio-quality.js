/* Quality review of works that have no saved score of their own.
   production / complexity / professionalism: on 27/12/2026 every work was reviewed again side by side,
   from 8 or 9 frames each, against what is expected of its own genre (a type animation is not
   compared with a 3D cinematic). A score saved in the admin always replaces the one here.
   meta: measured with ffprobe on the 1080p masters (or the original Blob upload). The technical
   score is computed from meta by quality-control.js, so formula changes apply here too.
   New uploads carry their own scores from the admin and never need an entry here. */
(function(root){
  'use strict';
  const fhd=(fps,duration,bytes)=>({width:1920,height:1080,fps,duration,bytes});
  const BLOB='https://fmctstqjja9h7bqg.public.blob.vercel-storage.com/gustavo/videos/';
  const reviews={
    // key: original slug, or the uploaded video URL for managed projects
    'awp-the-prince':               {production:82,complexity:88,professionalism:82,meta:fhd(60,30.19,19699580),cuts:14},
    'flip-emerald-sfx':             {production:76,complexity:86,professionalism:78,meta:fhd(60,30.04,30814059),cuts:24},
    'flip-emerald-original':        {production:75,complexity:84,professionalism:75,meta:fhd(60,30.02,39717280),cuts:24},
    'butterfly-gamma-dark':         {production:88,complexity:76,professionalism:87,meta:fhd(60,10.58,2638704),cuts:0},
    'awp-orange-studio':            {production:85,complexity:72,professionalism:84,meta:fhd(60,5.87,1847894),cuts:0},
    'cs2-the-exchange':             {production:80,complexity:72,professionalism:77,meta:fhd(30,3.07,868020),cuts:1},
    'cs2-golden-hour-directors-cut':{production:79,complexity:71,professionalism:76,meta:fhd(30,7.13,3069329),cuts:0},
    'cs2-golden-hour-wide-cut':     {production:77,complexity:69,professionalism:74,meta:fhd(30,10,3561681),cuts:1},
    'neon-gloves-reveal':           {production:81,complexity:75,professionalism:78,meta:fhd(30,3.07,2004313),cuts:0},
    'purple-gloves-studio':         {production:73,complexity:65,professionalism:72,meta:fhd(30,3.1,1596445),cuts:0},
    'awp-creator-intro':            {production:78,complexity:75,professionalism:79,meta:fhd(60,15.7,3947587),cuts:5},
    'awp-gameplay-showcase':        {production:68,complexity:73,professionalism:69,meta:fhd(60,8.58,5633860),cuts:3},
    'karambit-floating':            {production:67,complexity:62,professionalism:66,meta:fhd(60,3.8,1518263),cuts:0},
    'purple-karambit-inspect':      {production:64,complexity:57,professionalism:65,meta:fhd(60,10.98,2770730),cuts:0},
    'kinetic-type-coral':           {production:68,complexity:69,professionalism:68,meta:fhd(29.97,5.04,680863),cuts:0},
    'kinetic-type-mint':            {production:67,complexity:63,professionalism:66,meta:fhd(29.97,2.07,265723),cuts:0},
    [BLOB+'abertura-keydrop-treino-mvb5csle-AZAxdGtZjIZReauGlG0qO5L0yXJuuD.mp4']:
                                    {production:89,complexity:87,professionalism:90,meta:{width:2560,height:1440,fps:60,duration:14.87,bytes:15093682},cuts:2},
    [BLOB+'5y56-mvfq0qb3-guubpWQFtBCv84shHPqC05B9FgZbXl.mp4']:
                                    {production:71,complexity:70,professionalism:69,meta:fhd(30,2.03,6616213),cuts:0},
    [BLOB+'121231232131-mvludqwh-wVYhR8yO2C6WAaUPwGxttE1fzd7mjs.mp4']:
                                    {production:72,complexity:56,professionalism:68,meta:fhd(30,4.53,13609041),cuts:0},
    [BLOB+'adsasdadsa-mvrlhs9g-oN44gxztFOSHZqL26zKyQRFnlcyRCF.mp4']:
                                    {production:73,complexity:64,professionalism:73,meta:{width:1920,height:1080,duration:4.03},cuts:0},
    [BLOB+'edit-muito-foda-da-gugnir-mvtoy628-C1qvO8EIYpdmk9iiesQMs17FXovnrX.mp4']:
                                    {production:83,complexity:87,professionalism:82,meta:{width:1920,height:1080,fps:60,duration:30.67},cuts:15},
    [BLOB+'sequence-02-mx3mxbhe-iAcZgWLiQrEZMEI06GLpvCpXLvKbtZ.mp4']:
                                    {production:78,complexity:82,professionalism:77,meta:{width:1920,height:1080,fps:60,duration:32.1},cuts:5},
    [BLOB+'clean-motion-graphics-my69ig70-Tw5uslp7AxBRDLfvf0yFlB3gTnsUwb.mp4']:
                                    {production:88,complexity:78,professionalism:87,meta:{width:1920,height:1080,duration:2.53},cuts:0}
  };
  function lookup(key){
    const r=reviews[key];
    const Q=root.GustavoQuality;
    if(!r||!Q)return null;
    return Q.clean({production:r.production,complexity:r.complexity,professionalism:r.professionalism,technical:Q.technical(r.meta).score,source:'curator',confidence:'alta'});
  }
  const api={reviews,lookup};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.GustavoQualityBaseline=api;
})(typeof globalThis==='object'?globalThis:this);
