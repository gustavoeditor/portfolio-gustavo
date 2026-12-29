// Endereço antigo da imagem de prévia. A arte é um arquivo pronto porque o servidor não tem fontes para desenhar o texto.
module.exports=function handler(req,res){
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400');
 res.setHeader('Location','/social-image.png');
 return res.status(308).end();
};
