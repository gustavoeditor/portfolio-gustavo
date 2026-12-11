# Publicação no Creative Hub

Cada atualização de qualquer ferramenta do Creative Hub, inclusive do próprio Hub, deve ser publicada pelo atualizador do aplicativo. Use o fluxo de distribuição do projeto e preserve o canal e as condições de acesso de cada produto.

Antes de concluir a entrega, consulte o catálogo de produção, siga o feed do produto e verifique a versão, a URL de instalação e o SHA-256 dos bytes baixados. Se a publicação falhar, mantenha a versão como pendente até o download pelo Hub funcionar.

Se o GitHub Actions estiver sem acesso aos builds privados, use o conector autenticado do GitHub para obter o artefato da compilação aprovada. Com a conexão da Vercel do projeto, prepare os instaladores em uma implantação Preview isolada e use o armazenamento privado de releases já configurado. Confira o SHA-256 após reler cada objeto. Atualize juntos o registro, as rotas, os feeds e as versões da loja. Em produção, valide as respostas HTTP 206 e o SHA-256 do executável completo baixado em partes. Mantenha URLs temporárias de artefatos, credenciais e instaladores privados fora do repositório público.
