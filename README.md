# LisBOT

**No ar:** <https://lis-bot-beta.vercel.app>

## Objetivo:
Ajudar alunos de Ciência da Computação a estudar algoritmos: um chatbot que tira dúvidas, constrói e corrige pseudocódigo no formato das disciplinas de algoritmos, a partir de texto ou de fotos.

## Resumo:
1. **Qual o problema que vocês querem resolver?** Buscamos auxiliar alunos da área da computação em seus estudos de algoritmos, com enfoque na construção e correção de pseudocódigo.
2. **Qual a solução de vocês?** LisBOT é um chatbot que utiliza de RAG para responder, criar e resolver com maior precisão perguntas e exercícios no contexto do estudo de algoritmos. 
3. **Que outras soluções existem e por que a de vocês é melhor ou diferente?** Existem websites como o VisuAlg que permitem a visualização e execução de algoritmos com pseudocódigo, entretanto, nossa solução se difere ao oferecer um atendimento multimídia ao usuário permitindo que o mesmo tire suas dúvidas usando tanto fotos quanto linguagem natural. 
4. **Qual o escopo da solução de vocês?** A nossa aplicação tem em seu escopo o deploy de um chatbot com RAG que aceita linguagem natural e fotos. Quanto ao RAG, vamos dar um enfoque nos conteúdos das disciplinas de algoritmos dos dois primeiros anos do curso de Ciencia da Computaçao.
5. **Quais as features?** Um chatbot(LLM) multimodal.
6. **Como vocês vão incorporar IA via API na solução?** Chatbot.
7. **O que pode ou vai ficar para o futuro?** A implementação de um pseudo-compilador para realizar a checagem de corretude de pseudocódigo sem ter de utilizar a LLM da aplicação.
8. **Como vocês garantem que vão entregar esse projeto dentro de 2 meses?** Vamos fazer um planejamento inicial dividindo o período em semanas e atribuindo para cada semana uma tarefa, assim evoluindo progressivamente na construção da aplicação.

## Stack:

| Camada | Tecnologia |
|---|---|
| Frontend | Next.js |
| Backend | FastAPI + Pydantic |
| ORM | SQLAlchemy |
| Banco de dados | PostgreSQL (Supabase) |
| IA | Gemini via Google AI Studio |
| Containers | Docker + Docker Compose |
| CI/CD | GitHub Actions |
| Testes de API | pytest |
| Deploy | Vercel (frontend) · Render (backend) |
| Versionamento | Git + GitHub |

## Andamento:

- [x] Banco de dados (Supabase) com usuários, conversas e mensagens
- [x] Repositórios `UserRepo` e `ChatRepo` (SQLAlchemy)
- [x] API FastAPI com autenticação JWT e rotas de conversas
- [x] Integração com o Gemini (rota de envio de mensagens)
- [x] Envio de fotos e PDFs (multimodal; o arquivo não é guardado), pelo clipe, colando ou arrastando para a tela
- [x] Frontend Next.js ligado à API (login, conversas, pseudocódigo no formato da disciplina, imagem)
- [x] RAG com o material das disciplinas de algoritmos (File Search do Gemini)
- [x] Docker (`docker compose up`)
- [x] CI (GitHub Actions): testes do backend e lint/tipos/build do frontend
- [x] Deploy: frontend na Vercel e API no Render (ver "Deploy")

## Rodar com Docker:

Precisa só do [Docker](https://docs.docker.com/get-docker/). Na raiz do repositório:

```bash
docker compose up --build
```

Abra <http://localhost:3000> e crie uma conta. O compose sobe três containers:

- `db`: um Postgres **local e vazio**, criado pelo `backend/schema.sql` (não é o Supabase do grupo). Os dados ficam no volume `db-data`; `docker compose down -v` apaga tudo.
- `backend`: a API em <http://localhost:8000>.
- `frontend`: o site em <http://localhost:3000>.

Para o bot responder, ponha a `GEMINI_API_KEY` (e o `GEMINI_FILE_SEARCH_STORE`, se tiver) no `.env` da raiz: o compose lê esse arquivo, mas sempre usa o banco do container, e não o `DATABASE_URL` dele. Sem a chave, o resto funciona e as perguntas dão erro `502`.

## Estrutura do backend:

```
backend/
├── requirements.txt
├── conhecimento/
│   ├── metodologia.md   # instruções do bot (regras e pseudocódigo da disciplina)
│   └── pdfs/            # PDFs da disciplina (fora do git, ver "RAG")
├── scripts/             # preparam e indexam o material do RAG
├── src/
│   ├── main.py          # app FastAPI (CORS, rotas, /health)
│   ├── api/             # rotas, schemas de request/response e dependências
│   ├── core/            # configuração (.env) e JWT
│   ├── domain/          # modelos de domínio (Pydantic)
│   ├── models/          # tabelas (SQLAlchemy)
│   ├── repo/            # acesso ao banco (UserRepo, ChatRepo)
│   └── service/         # Gemini: chatService (regras do LisBOT) e geminiService (chamadas à API)
└── tests/
```

## Como rodar o backend:

Requer Python 3.11 ou superior (testado com 3.11 e 3.14).

1. Crie o ambiente virtual na raiz do repositório e instale as dependências:

   ```bash
   python -m venv venv
   venv\Scripts\activate          # Windows
   source venv/bin/activate       # Linux/macOS
   pip install -r backend/requirements.txt
   ```

2. Copie o `.env.example` para `.env` **na raiz do repositório** e preencha:

   | Variável | Descrição |
   |---|---|
   | `DATABASE_URL` | URL de conexão do Supabase (ex.: `postgresql+psycopg2://...`). Peça ao grupo, ou monte um banco próprio (ver "Banco próprio") |
   | `DB_SSLMODE` | SSL da conexão com o banco (padrão: `require`, exigido pelo Supabase; use `disable` num Postgres local) |
   | `JWT_SECRET` | Segredo para assinar os tokens. Gere com `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
   | `JWT_EXPIRE_MINUTES` | Validade do token em minutos (padrão: 60) |
   | `LOGIN_MAX_FAILURES` / `LOGIN_WINDOW_MINUTES` | Senhas erradas aceitas por login dentro da janela, em minutos (padrão: 5 / 15). Passou disso, aquele login recebe `429` até a tentativa errada mais antiga sair da janela |
   | `CORS_ORIGINS` | Origens que podem chamar a API, separadas por vírgula (padrão: `http://localhost:3000`) |
   | `GEMINI_API_KEY` | Chave do Google AI Studio. Sem ela, a rota de mensagens responde `502` |
   | `GEMINI_MODELS` | Modelos tentados em ordem quando um está sobrecarregado |
   | `GEMINI_TIMEOUT_MS` / `GEMINI_DEADLINE_MS` | Tempo máximo por modelo e para a pergunta toda, em ms (padrão: 120000 / 230000). O prazo total conta desde antes do filtro de escopo e fica abaixo dos 240 s do front. Se o tempo acabar, o aluno vê "a resposta demorou demais" (`504`), e não "sobrecarregado" |
   | `GEMINI_GUARD_ENABLED` | Liga o filtro de escopo, que recusa perguntas fora da disciplina antes de chamar o modelo principal (padrão: `true`; `false` economiza cota em testes) |
   | `GEMINI_GUARD_MODEL` | Modelo do filtro (padrão: `gemini-3.1-flash-lite`). Use um que não esteja em `GEMINI_MODELS`, para não gastar o limite por minuto do modelo que responde |
   | `GEMINI_GUARD_TIMEOUT_MS` | Tempo máximo do filtro, em ms (padrão e mínimo aceito pelo Google: 10000). Conta dentro do `GEMINI_DEADLINE_MS`. Se o filtro falhar, a pergunta passa e só o prompt segura |
   | `GEMINI_FILE_SEARCH_STORE` | Índice do material da disciplina, gerado pelo `indexarMaterial.py` (ver "RAG"). Vazio = responde sem o material |

3. Inicie o servidor a partir da pasta `backend/`:

   ```bash
   cd backend
   uvicorn src.main:app --reload
   ```

   A documentação interativa da API fica em http://localhost:8000/docs.

## Banco próprio:

O `backend/schema.sql` cria as tabelas (`users`, `conversation` e `messages`) iguais às do Supabase do grupo, mais o usuário 1 e a conversa 1 que os testes de banco usam. Serve para um Postgres local ou outro projeto do Supabase:

```bash
createdb lisbot
psql -d lisbot -f backend/schema.sql
```

No `.env`, aponte para ele:

```
DATABASE_URL=postgresql+psycopg2://postgres:<senha>@localhost:5432/lisbot
DB_SSLMODE=disable
```

O script pode rodar de novo sem apagar nada: só cria o que falta.

## Como rodar o frontend:

Requer Node.js 20.9 ou superior (testado com o 24). Com o backend rodando em `http://localhost:8000`:

```bash
cd frontend
npm ci
npm run dev
```

Abra <http://localhost:3000> e crie uma conta. As variáveis (`API_URL`, `AUTH_SECRET`, `USE_MOCKS`) estão em `frontend/.env.example`, e o resto em `frontend/README.md`.

## API:

As rotas marcadas com 🔒 exigem o header `Authorization: Bearer <token>`, obtido em `/auth/login`.

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/health` | Verifica se a API está no ar |
| `POST` | `/auth/register` | Cria um usuário (`login`: 8–20 caracteres `a-z 0-9 _ . @`; `password`: mínimo 8) |
| `POST` | `/auth/login` | Retorna o token JWT. `401` se o login ou a senha estão errados; `429` (com `Retry-After`, em segundos) depois de muitas senhas erradas para o mesmo login, mesmo que a senha agora esteja certa |
| `GET` | `/auth/me` 🔒 | Dados do usuário logado |
| `PATCH` | `/auth/password` 🔒 | Troca a senha (exige a senha atual) |
| `POST` | `/conversations` 🔒 | Cria uma conversa |
| `GET` | `/conversations` 🔒 | Lista as conversas do usuário (`?include_archived=true` inclui as arquivadas) |
| `GET` | `/conversations/{id}` 🔒 | Conversa com todas as mensagens |
| `PATCH` | `/conversations/{id}/archive` 🔒 | Arquiva a conversa |
| `POST` | `/conversations/{id}/messages` 🔒 | Envia uma pergunta (`content`, até 4000 caracteres) e, opcionalmente, um anexo (`image`: `mime_type` PNG, JPEG, WebP ou `application/pdf` e `data` em base64, até 5 MB), e retorna a resposta do Gemini. A pergunta e a resposta são salvas na conversa; o anexo não é salvo (se a pergunta for só o anexo, fica salvo `[imagem]` ou `[pdf]`) |

Na rota de mensagens: `409` se a conversa está arquivada; `503` se o Google recusou todos os modelos por sobrecarga ou cota esgotada; `504` se o tempo acabou antes de algum modelo responder (mesmo que outro tenha dado sobrecarga); `502` se a chamada ao Gemini está errada (chave inválida, modelo inexistente). Nesses três casos nada é salvo, e o detalhe do erro fica só no log do servidor.

Cada usuário só acessa as próprias conversas; a conversa de outro usuário retorna `404`.

## RAG:

O bot consulta o material da disciplina pelo **File Search** do Gemini: o Google guarda o índice e busca os trechos relevantes a cada pergunta. Os PDFs ficam fora do git; peça a pasta ao grupo.

O índice pertence ao projeto do Google da chave que o criou. Usando a chave do projeto, basta colocar o `GEMINI_FILE_SEARCH_STORE` no `.env`. Para criar um índice novo (outra chave ou material novo), a partir da raiz do repositório:

1. Coloque as pastas `DATL/` e `Desenvolvimento de Algoritmos/` em `backend/conhecimento/pdfs/`.
2. `python backend/scripts/prepararMaterial.py`: extrai o texto e corrige os símbolos da fonte Symbol (`←`, `≠`, `≤`, `≥`), gerando `backend/conhecimento/material/`.
3. `python backend/scripts/indexarMaterial.py`: envia o material ao Google e mostra a linha `GEMINI_FILE_SEARCH_STORE=...` para colar no `.env`.

O comportamento do bot (escopo, abordagem top-down, assinatura, pseudocódigo) fica em `backend/conhecimento/metodologia.md`. Depois de editar esse arquivo, reinicie o servidor.

## Testes:

A partir da pasta `backend/`:

```bash
pytest
```

- `tests/test_api.py` testa as rotas com repositórios falsos em memória, sem usar o banco.
- `tests/test_messages.py` testa a rota de mensagens, o `chatService` e o `geminiService` com o Gemini falso: não usa chave nem internet.
- `tests/test_guard.py` testa o filtro de escopo e os filtros de segurança, também com o Gemini falso.
- `tests/test_user_repo.py`, `tests/test_chat_repo.py` e `tests/test_db_connection.py` usam o **banco compartilhado** do Supabase:
  - **o mesmo banco da produção**: as contas e conversas dos alunos ficam nele;
  - dependem do usuário 1 e da conversa 1, que não devem ser apagados;
  - apagam tudo o que criam ao terminar, pelas fixtures `db_cleanup` e `restore_fixture_conversation` (`tests/conftest.py`). Ao escrever um teste novo que cria dados, registre os ids em `db_cleanup` para que eles também sejam apagados.

O GitHub Actions (`.github/workflows/ci.yml`) roda tudo isso a cada PR e a cada push no `main`, com Python 3.11 e 3.14. Lá os testes de banco usam um Postgres descartável criado pelo `backend/schema.sql`, nunca o Supabase do grupo, e nenhum segredo é necessário. O mesmo workflow roda lint, checagem de tipos e build do frontend.

## Deploy:

O site está em <https://lis-bot-beta.vercel.app>. O front fica na **Vercel** e a API no **Render**; o banco é o Supabase do grupo. Cada merge no `main` publica a nova versão nos dois automaticamente.

**API no Render** (Web Service ligado ao GitHub):

| Campo | Valor |
|---|---|
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn src.main:app --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/health` |

Variáveis: `PYTHON_VERSION` (`3.11.11`), `DATABASE_URL` (a string do **Session pooler** do Supabase, com `postgresql+psycopg2://`: o Render não conecta pelo endereço direto), `JWT_SECRET` (diferente do de desenvolvimento), `GEMINI_API_KEY` e `GEMINI_FILE_SEARCH_STORE`. As outras da tabela de "Como rodar o backend" são opcionais.

**Front na Vercel:** Root Directory `frontend`, com as variáveis `API_URL` (o endereço https do Render, sem barra no fim), `AUTH_SECRET` e `USE_MOCKS=false`. Detalhes e checklist em `frontend/docs/DEPLOY.md`.

Pontos de atenção:

- **O banco da produção é o mesmo do desenvolvimento e dos testes locais.** Os testes apagam o que criam, mas os dados dos alunos ficam misturados com os de teste. Para separar, crie outro projeto no Supabase com o `backend/schema.sql` e troque o `DATABASE_URL` no Render.
- **No plano gratuito, o Render desliga a API depois de 15 minutos sem uso** e leva perto de 1 minuto para voltar. O site espera até 240 s, então a primeira pergunta depois de um tempo parado só demora mais. O plano pago do Render não desliga.
- **A cota gratuita do Gemini** é pequena para uma turma inteira: sem cota, o bot responde "sobrecarregado" (`503`).
