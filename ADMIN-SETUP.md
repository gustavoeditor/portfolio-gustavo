# Painel privado e publicação de vídeos

Site: https://portfolio-gustavo-chi.vercel.app/

Painel: https://portfolio-gustavo-chi.vercel.app/admin

## Uso

1. Entre com sua senha administrativa. Se a autenticação em duas etapas estiver configurada, informe também o código do seu autenticador.
2. Arraste um MP4 ou WebM, de até 250 MB, para o painel. Soltar um arquivo fora da caixa de envio dentro do painel também seleciona o vídeo.
3. O navegador captura oito quadros distribuídos pelo vídeo e cria uma capa. Se o formato não puder ser decodificado, selecione uma capa manualmente.
4. Confira título, categoria, descrição e nota. A IA olha quadros do vídeo, não o áudio. Se ela não responder, a categoria vem do nome do arquivo e a nota começa no meio (74): ajuste nos controles de Produção, Complexidade e Profissionalismo. O painel mostra na hora em que lugar o vídeo entra, com o mesmo cálculo da página inicial.
5. Clique em **Publicar no site**. Aguarde a confirmação de publicação.

Na página pública e na tela de login, soltar um arquivo não abre mais o vídeo no navegador: aparece uma orientação para usar o painel privado. Nenhum visitante pode publicar sem autenticação.

Após uma falha de publicação, use novamente o botão Publicar mantendo a aba aberta: os arquivos já enviados são reaproveitados e um identificador impede duplicação do projeto. Recarregar a aba perde esse estado temporário; vídeos incompletos podem ficar no armazenamento e ser removidos pelo proprietário depois de conferir o catálogo.

## Editar, esconder e excluir

- **Editar** (em "Publicados por este painel"): muda título, categoria, descrição, nota e ordem sem reenviar o vídeo.
- **Retirar do site** (em "Vídeos no site"): esconde e pode voltar quando quiser.
- **Excluir**: remove da lista de vez. O arquivo continua no Blob, mas para voltar é preciso enviar de novo.

## Como a ordem é decidida

Nota = produção 35% + profissionalismo 30% + complexidade 25% + técnica 10%. A técnica é medida no arquivo; loop curto e fundo liso não perdem pontos. Um vídeo sem nota fica no meio da galeria, nunca automaticamente no fim. Uma posição fixada no painel sempre vence. As notas dos vídeos que não têm avaliação salva ficam em `portfolio-quality.js`.

## Armazenamento conectado em produção

Em 16/10/2026, o Blob público `gustavo-portfolio-media` foi criado em São Paulo (GRU1) e conectado somente ao ambiente Production do projeto `portfolio-gustavo`. A conexão usa OIDC e provisiona `BLOB_STORE_ID` e `BLOB_WEBHOOK_PUBLIC_KEY`, sem adicionar um token permanente ao projeto. A implantação foi atualizada e a API pública confirmou `enabled: true`.

O acesso da integração ao time `gustavo-editor` retornou HTTP 403; a criação e a conexão foram concluídas pelo navegador, com autorização do proprietário. O SDK obtém o token OIDC do contexto da requisição em produção; não é obrigatório existir um `VERCEL_OIDC_TOKEN` em `process.env`.

Para reconectar no futuro, abra o projeto **portfolio-gustavo** no time **gustavo-editor** da Vercel, entre em **Storage**, crie ou selecione um **Blob público** e conecte-o ao ambiente **Production**. Mantenha o armazenamento na conta proprietária e confira os limites de armazenamento e transferência do plano.

O painel aceita dois tipos de conexão:

- **Conexão por token:** variável privada `BLOB_READ_WRITE_TOKEN`.
- **Conexão por OIDC:** `BLOB_STORE_ID`, `BLOB_WEBHOOK_PUBLIC_KEY` e o `VERCEL_OIDC_TOKEN` disponibilizado pela Vercel. O upload usa URLs assinadas com limite de caminho, tipo e tamanho. Conecte pelo painel da Vercel para que as variáveis sejam provisionadas corretamente.

Após conectar, faça **Redeploy** de produção e recarregue o painel. Não publique o valor de nenhum token no repositório ou no chat.

O fluxo completo passou em navegador com um vídeo real e armazenamento simulado. A conexão real do Blob foi confirmada pela API do site. A tentativa de login no painel de vídeos foi recusada por senha incorreta, portanto o envio e a publicação de um vídeo pelo painel em produção ainda aguardam o acesso administrativo correto.

## Análise visual

A prioridade de autenticação é:

1. `OPENAI_API_KEY` já configurada, com modelo `OPENAI_VISION_MODEL` ou `gpt-4.1-mini`.
2. Vercel AI Gateway, usando `AI_GATEWAY_API_KEY` ou OIDC da implantação, com `AI_GATEWAY_MODEL` ou `openai/gpt-4.1-mini`.

Na verificação do painel da Vercel em 16/10/2026, o AI Gateway mostrava crédito zerado e solicitava verificação de cartão para liberar o crédito gratuito. Essa etapa não foi concluída.

A disponibilidade de credenciais não garante saldo ou acesso do provedor. A conta da Vercel pode exigir verificação ou créditos para utilizar o Gateway. Se o serviço recusar a análise, o painel continua permitindo escolher os dados manualmente e informa a origem da sugestão. Não é obrigatório contratar outro serviço para publicar manualmente.

Nenhuma chave deve ir para o front-end. O código do cliente de upload é empacotado no próprio site em `vendor/blob-client.js`, sem importar scripts de um CDN externo no painel.

## Segurança

- `ADMIN_PASSWORD` e `ADMIN_SESSION_SECRET` são obrigatórios e privados.
- Cookies `HttpOnly`, `Secure`, `SameSite=Strict`, validade de 12 horas. Alterar senha ou segredo do autenticador invalida as sessões anteriores.
- As operações administrativas verificam a sessão e a origem. A publicação e análise exigem também um cabeçalho exclusivo do painel.
- O login limita a dez tentativas por 15 minutos, por endereço de origem e instância. Esse limite em memória é suplementar e não representa proteção global entre todas as instâncias.
- Para tornar o limite compartilhado, conecte Upstash Redis e configure `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. Se Redis estiver configurado mas indisponível, novos logins são recusados temporariamente.
- Para ativar autenticação em duas etapas, cadastre um segredo Base32 do autenticador na variável privada `ADMIN_TOTP_SECRET` e no seu app de autenticação, usando TOTP/SHA-1, seis dígitos, período de 30 segundos. Guarde uma cópia segura fora do site antes de ativar. A simples publicação do código não ativa essa opção.
- Arquivos publicados precisam pertencer ao Blob deste portfólio, ter tipo/tamanho permitidos e assinatura binária compatível com vídeo ou imagem. Essa validação não é um antivírus.
- O catálogo usa gravação condicional por ETag para evitar sobrescrever alterações feitas em outra aba. Se houver conflito, o servidor relê o catálogo e repete a mudança até três vezes antes de avisar.
- Antes de alterar um catálogo existente, uma cópia imutável da versão anterior é salva em `gustavo-admin/history/`. Os snapshots contêm apenas os mesmos dados públicos do catálogo. Para recuperar, o proprietário pode consultar essas cópias no Blob e restaurar os registros desejados. Ainda não há um botão de restauração no painel.
- Retirar um projeto do site preserva o arquivo original. Os 17 vídeos estáticos permanecem no `projetos.json` e são mantidos caso o armazenamento esteja indisponível.
- Cabeçalhos impedem incorporar o site em frames e restringem objetos, base de URLs e envio de formulários. O painel tem política de scripts e conexões mais restrita.

Estas camadas reduzem o risco; não são uma garantia de impossibilidade de invasão. O gerenciamento de conta da Vercel e GitHub, suas permissões e autenticação em duas etapas também dependem do proprietário.

## Desenvolvimento e validação

```sh
npm ci
npm run build:upload-client
npm test
```

`npm test` valida o portfólio, a resolução de fotos dos canais e cenários de autenticação, limitação de tentativas, TOTP, autorização de upload, validação de mídia, conflitos do catálogo, publicação idempotente e fallback da análise visual. Os testes de serviços usam simulações, sem credenciais reais.
