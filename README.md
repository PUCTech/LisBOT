# LisBOT

## Objetivo:
pass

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
| Testes de API | pytest + coleção Postman |
| Deploy | Vercel (frontend) · Render (backend) |
| Versionamento | Git + GitHub |

## Andamento:

- [x] Banco de dados (Supabase) com usuários, conversas e mensagens
- [x] Repositórios `UserRepo` e `ChatRepo` (SQLAlchemy)
- [x] API FastAPI com autenticação JWT e rotas de conversas
- [ ] Integração com o Gemini (rota de envio de mensagens)
- [ ] Envio de fotos (multimodal)
- [ ] RAG com o material das disciplinas de algoritmos
- [ ] Docker, CI (GitHub Actions) e deploy

## Estrutura do backend:

```
backend/
├── requirements.txt
├── src/
│   ├── main.py          # app FastAPI (CORS, rotas, /health)
│   ├── api/             # rotas, schemas de request/response e dependências
│   ├── core/            # configuração (.env) e JWT
│   ├── domain/          # modelos de domínio (Pydantic)
│   ├── models/          # tabelas (SQLAlchemy)
│   └── repo/            # acesso ao banco (UserRepo, ChatRepo)
└── tests/
```

## Como rodar o backend:

Requer Python 3.10 ou superior.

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
   | `DATABASE_URL` | URL de conexão do Supabase (ex.: `postgresql+psycopg2://...`) |
   | `JWT_SECRET` | Segredo para assinar os tokens. Gere com `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
   | `JWT_EXPIRE_MINUTES` | Validade do token em minutos (padrão: 60) |
   | `CORS_ORIGINS` | Origens que podem chamar a API, separadas por vírgula (padrão: `http://localhost:3000`) |

   O `.env` nunca deve ser commitado (já está no `.gitignore`).

3. Inicie o servidor a partir da pasta `backend/`:

   ```bash
   cd backend
   uvicorn src.main:app --reload
   ```

   A documentação interativa da API fica em http://localhost:8000/docs.

## API:

As rotas marcadas com 🔒 exigem o header `Authorization: Bearer <token>`, obtido em `/auth/login`.

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/health` | Verifica se a API está no ar |
| `POST` | `/auth/register` | Cria um usuário (`login`: 8–20 caracteres `a-z 0-9 _ . @`; `password`: mínimo 8) |
| `POST` | `/auth/login` | Retorna o token JWT |
| `GET` | `/auth/me` 🔒 | Dados do usuário logado |
| `PATCH` | `/auth/password` 🔒 | Troca a senha (exige a senha atual) |
| `POST` | `/conversations` 🔒 | Cria uma conversa |
| `GET` | `/conversations` 🔒 | Lista as conversas do usuário (`?include_archived=true` inclui as arquivadas) |
| `GET` | `/conversations/{id}` 🔒 | Conversa com todas as mensagens |
| `PATCH` | `/conversations/{id}/archive` 🔒 | Arquiva a conversa |

Cada usuário só acessa as próprias conversas; a conversa de outro usuário retorna `404`.

## Testes:

A partir da pasta `backend/`:

```bash
pytest
```

- `tests/test_api.py` testa as rotas com repositórios falsos em memória, sem usar o banco.
- `tests/test_user_repo.py`, `tests/test_chat_repo.py` e `tests/test_db_connection.py` usam o **banco compartilhado** do Supabase:
  - dependem do usuário 1 e da conversa 1, que não devem ser apagados;
  - apagam tudo o que criam ao terminar, pelas fixtures `db_cleanup` e `restore_fixture_conversation` (`tests/conftest.py`). Ao escrever um teste novo que cria dados, registre os ids em `db_cleanup` para que eles também sejam apagados.
