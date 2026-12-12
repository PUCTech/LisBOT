# Camada de API do front-end

Tudo que fala com o back-end passa por `src/lib/api/`. O resto do app (telas e
componentes) nunca chama `fetch` direto. As chamadas partem do **servidor do
Next.js** (não do navegador), então não há problema de CORS e a URL do back-end
não fica exposta. O único `fetch` está em `http.ts`, que também coloca o token
(`Authorization: Bearer ...`).

Por padrão o front fala com o FastAPI de `API_URL`. Com `USE_MOCKS=true`, tudo
vira dados simulados em memória (`mock-db.ts`), só para demonstrar a interface.

## Rotas do back-end usadas

Os formatos estão em `mappers.ts` (espelham `backend/src/api/schemas.py`).

| Uso | Método e caminho | Corpo | Resposta |
|---|---|---|---|
| Cadastro | `POST /auth/register` | `{ login, password }` | 201; **409** se o login já existe; 422 se inválido |
| Login | `POST /auth/login` | `{ login, password }` | `{ access_token }`; **401** se errado |
| Quem está logado | `GET /auth/me` | – | `{ user_id, login }` |
| Histórico | `GET /conversations?include_archived=true` | – | `[{ conversation_id, title, archived, messages_count }]` |
| Uma conversa | `GET /conversations/{id}` | – | o mesmo, mais `interactions: [{ question, answer }]`; 404 se não é sua |
| Nova conversa | `POST /conversations` | `{ title }` | a conversa |
| Arquivar | `PATCH /conversations/{id}/archive` | – | a conversa |
| Enviar pergunta | `POST /conversations/{id}/messages` | `{ content, image? }` | `{ question, answer }` |

- `role` é o `MessageRole` do back (USER = 0, MODEL = 1).
- `image` é `{ mime_type, data }`: PNG, JPEG, WebP ou PDF (`application/pdf`) em
  base64. O back confere o tipo pelos bytes, passa o arquivo ao Gemini e **não o
  guarda**. Uma pergunta que era só o anexo fica salva como `[imagem]` ou `[pdf]`;
  a tela mostra "Imagem (não salva)" ou "PDF (não salvo)". Enquanto a aba
  estiver aberta, o navegador continua mostrando a imagem ou o nome do PDF
  (`src/lib/session-images.ts`).
- Erros: `401` leva ao login (`/sessao-expirada`); `409` = conversa arquivada;
  `429` = login bloqueado por muitas senhas erradas (a tela de login mostra o aviso);
  `503` = o Gemini está sobrecarregado ou sem cota; `504` = a resposta demorou
  demais (o tempo acabou antes de algum modelo terminar); `502` = erro na chamada ao Gemini. O
  texto do back (em inglês) não é mostrado: `http.ts` tem as mensagens em português.
- O back ainda não renomeia, desarquiva nem exclui conversas. O menu de cada
  conversa mostra só "Arquivar" (`archiveOnly` em `mappers.ts`); as outras
  ações existem só no modo simulado.

## Sessão

O cookie de sessão (`src/lib/auth/`) é httpOnly e assinado, e guarda o token do
back. Ele vence junto com o token (o `exp` do JWT, em geral 60 minutos). Um
`401` do back em qualquer tela também leva ao login.

## Imagens e PDFs

O aluno anexa pelo clipe, colando (Ctrl+V) ou arrastando o arquivo para a tela;
um arquivo por mensagem. O navegador reduz a foto (no máximo 1600 px e 900 KB,
JPEG/PNG/WebP). O PDF não pode ser reduzido: vai como está, até 3 MB
(`MAX_PDF_BYTES`). A ação de servidor confere o formato pelos bytes antes de
enviar ao back. O corpo da Server Action aceita até 4 MB
(`experimental.serverActions.bodySizeLimit` no `next.config.ts`), abaixo do
limite de 4,5 MB por requisição da Vercel; o back aceita até 5 MB.

## Arquivos

| Arquivo | Função |
|---|---|
| `config.ts` | `USE_MOCKS` e `API_URL` |
| `http.ts` | único `fetch`; erros em português (`ApiError`); coloca o token |
| `auth.ts` | cadastro e login |
| `mappers.ts` | converte o formato do back no formato do front |
| `conversations.ts`, `messages.ts` | leitura das conversas e mensagens; arquivar |
| `conversation-actions.ts` | ações de servidor do menu de cada conversa |
| `chat.ts` | envio da pergunta (cria a conversa na primeira) |
| `actions.ts` | ação de servidor chamada pelo campo de entrada |
| `images.ts`, `image-check.ts` | imagens do modo simulado e verificação do formato real |
| `mock-db.ts` | dados e respostas simulados |

## Testando o modo simulado

Com `USE_MOCKS=true`, entre com `lisbot.demo` / `lisbot1234`.

- Pergunte sobre *inserir*, *remover* ou *esforço computacional* para ver
  respostas com blocos de pseudocódigo.
- Inclua `#erro` na mensagem para ver o estado de falha e o "Tentar novamente".
