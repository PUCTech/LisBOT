# Camada de API do front-end

Tudo que fala com o back-end passa por `src/lib/api/`. O resto do app (telas e
componentes) nunca chama `fetch` direto. Por padrão tudo é **simulado**
(`mock-db.ts`); para conectar ao FastAPI não é preciso mexer nas telas.

## Como conectar quando o back-end estiver pronto

1. Copie `.env.example` para `.env.local` (na pasta `frontend/`).
2. Defina `USE_MOCKS=false` e `API_URL` com o endereço do FastAPI.
3. Se as rotas ou os campos do FastAPI forem diferentes dos abaixo, ajuste só:
   - os caminhos em `conversations.ts`, `messages.ts` e `chat.ts`;
   - os formatos de resposta em `mappers.ts`.
4. Reinicie o `npm run dev`.
5. Na Vercel, cadastre as mesmas variáveis (`USE_MOCKS`, `API_URL`).

As chamadas partem do **servidor do Next.js** (não do navegador), então não há
problema de CORS e a URL do back-end não fica exposta.

## Rotas que o front espera (PROPOSTA: ainda não existem no back-end)

| Uso | Método e caminho | Corpo | Resposta |
|---|---|---|---|
| Histórico | `GET /conversations` | – | `[{ id, title, archived }]` |
| Uma conversa | `GET /conversations/{id}` | – | `{ id, title, archived }` (404 se não existe) |
| Mensagens | `GET /conversations/{id}/interactions` | – | `[{ question: {role, content}, answer: {role, content} \| null }]` |
| Nova conversa | `POST /conversations` | `{ title }` | `{ id, title, archived }` |
| Enviar pergunta | `POST /conversations/{id}/interactions` | `{ content }` | `{ question, answer }` |

`role` é o `MessageRole` do back (USER = 0, MODEL = 1). O pseudocódigo da
resposta deve vir como descrito em `src/lib/pseudocode.ts` (bloco cercado com
a linguagem `pseudocodigo`, aninhamento por indentação, sem `fimse` etc.).

## Envio de imagem (Etapa 9)

O navegador reduz a foto (no máximo 1600 px e 900 KB, JPEG/PNG/WebP) e a ação
de servidor confere o formato pelos bytes. Na API, a mesma rota de enviar
pergunta ganha uma variante:

| Uso | Método e caminho | Corpo | Resposta |
|---|---|---|---|
| Pergunta com imagem | `POST /conversations/{id}/interactions` | **multipart**: `content` (texto, pode ser vazio) + `image` (arquivo) | `{ question, answer }`; `question.image_id` com o id da imagem |
| Ler imagem | `GET /images/{image_id}` | – | os bytes da imagem; 404 (ou 403) se for de outra pessoa |

`GET /conversations/{id}/interactions` deve incluir `image_id` na pergunta que
tem imagem. O front serve a imagem em `/imagens/{id}` (rota própria que confere
a sessão e anexa o token). O back deve repassar os bytes ao Gemini, guardar a
imagem e **validar tipo e tamanho de novo** (o front não é confiável).

Limite: o corpo de uma Server Action tem 1 MB por padrão no Next.js, por isso
o teto de 900 KB. Para aceitar mais, aumente `experimental.serverActions.bodySizeLimit`
no `next.config.ts` e `MAX_IMAGE_BYTES` em `limits.ts`.

## Gerenciar conversas (Etapa 8)

| Uso | Método e caminho | Corpo | Resposta |
|---|---|---|---|
| Renomear / arquivar / desarquivar | `PATCH /conversations/{id}` | `{ title? , archived? }` | `{ id, title, archived }` ou 204 |
| Excluir | `DELETE /conversations/{id}` | – | 204 (apaga também as mensagens) |

`GET /conversations` deve devolver **também as arquivadas** (`archived: true`):
a barra lateral as mostra numa seção "Arquivadas". Conversa de outra pessoa
deve dar 404 (ou 403) em todas as rotas. As ações de servidor estão em
`conversation-actions.ts`.

## Login e cadastro (Etapa 7)

Sessão por cookie **httpOnly e assinado** (`lib/auth/`, sem dependências). O
`proxy.ts` manda quem não está logado para `/login`; a camada de dados e as
Server Actions conferem a sessão de novo. Com `USE_MOCKS=false`, o token do
back vai no cabeçalho `Authorization: Bearer ...` (só em `http.ts`).

| Uso | Método e caminho | Corpo | Resposta |
|---|---|---|---|
| Cadastro | `POST /auth/register` | `{ login, password }` | 201; **409** se o login já existe; 422 se inválido |
| Login | `POST /auth/login` | `{ login, password }` | `{ access_token, user_id, login }`; **401** se errado |

O que o **back-end** precisa fazer (o front não substitui isto):

- guardar a senha com hash (bcrypt/argon2), nunca em texto puro;
- em **todas** as rotas `/conversations...`, filtrar pelo dono do token e
  responder 404 (ou 403) para conversa de outra pessoa;
- limitar tentativas de login (força bruta);
- validar o login com o mesmo padrão de `UserDomain.py` (8 a 20 de `a-z0-9_.@`).

No modo simulado existe o usuário `lisbot.demo` / `lisbot1234`, dono das
conversas de exemplo. Contas novas começam sem conversas.

## Modo híbrido (back atual)

`USE_MOCKS=true` + `CHAT_FROM_BACKEND=true`: a resposta vem de
`POST /chat/perguntar` (`backend-chat.ts`); contas e conversas seguem simuladas;
imagem desligada. Detalhes em `docs/ALINHAMENTO-BACK.md`.

## Etapa 10: conectar e publicar

Veja `docs/DEPLOY.md`. Para conferir se o back cumpre este contrato:
`node scripts/check-backend.mjs <url-do-back>`. `backend-contract/reference_api.py`
é uma API de referência (não é o back do projeto). Em produção, o servidor
recusa iniciar sem `AUTH_SECRET` e, com `USE_MOCKS=false`, sem `API_URL`
(`src/instrumentation.ts`). Um `401` do back em qualquer tela leva ao login.

## Arquivos

| Arquivo | Função |
|---|---|
| `config.ts` | `USE_MOCKS` e `API_URL` |
| `http.ts` | único `fetch`; erros em português (`ApiError`); coloca o token |
| `auth.ts` | cadastro e login (simulado ou real) |
| `mappers.ts` | converte o formato do back no formato do front |
| `conversations.ts`, `messages.ts` | leitura e, em `conversations.ts`, renomear/arquivar/excluir |
| `images.ts`, `image-check.ts` | leitura de imagens e verificação do formato real |
| `conversation-actions.ts` | ações de servidor do menu de cada conversa |
| `chat.ts` | envio da pergunta (simulado ou real) |
| `actions.ts` | ação de servidor chamada pelo campo de entrada |
| `mock-db.ts` | dados e respostas simulados (pode ser apagado depois) |

## Testando o modo simulado

- Pergunte sobre *inserir*, *remover* ou *esforço computacional* para ver
  respostas com blocos de pseudocódigo.
- Inclua `#erro` na mensagem para ver o estado de falha e o "Tentar novamente".
