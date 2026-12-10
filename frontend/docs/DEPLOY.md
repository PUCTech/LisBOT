# Conectar ao FastAPI e publicar na Vercel

## 1. O back-end

O front fala com as rotas do FastAPI descritas em `src/lib/api/README.md`
(e no README da raiz). Se um nome de campo ou caminho do back mudar, o ajuste é
só em `src/lib/api/mappers.ts` e nos caminhos de `conversations.ts`,
`messages.ts`, `chat.ts` e `auth.ts`. As telas não mudam.

## 2. Rodar localmente com o back real

```bash
cp .env.example .env.local   # API_URL=http://localhost:8000
npm run dev
```

## 3. Publicar na Vercel

1. Suba o projeto para o GitHub e importe na Vercel. Se o repositório tem
   `backend/` e `frontend/`, em **Root Directory** escolha `frontend`.
2. Em **Settings → Environment Variables**, cadastre (Production e Preview):

| Variável | Valor |
|---|---|
| `USE_MOCKS` | `false` |
| `API_URL` | endereço **https** público do FastAPI, sem barra no fim |
| `AUTH_SECRET` | texto aleatório de 16+ caracteres (comando abaixo) |

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

3. Faça o deploy. Se faltar `API_URL` ou `AUTH_SECRET`, o servidor **recusa
   iniciar** e o log da Vercel mostra qual variável falta.

Pontos que costumam dar problema:

- **O back precisa estar na internet.** As chamadas saem do servidor da Vercel,
  então `localhost` não funciona. Não precisa configurar CORS (não é o navegador
  que chama o back).
- **Tempo de resposta.** O Gemini pode demorar. O front espera até 60 s
  (`API_TIMEOUT_MS` em `config.ts`) e o layout declara `maxDuration = 60`.
  Confira o limite do seu plano na Vercel; se for menor, reduza os dois valores.
- **Tamanho da imagem.** O navegador reduz a foto para até 900 KB (limite de
  1 MB de uma Server Action). Está abaixo do limite de 4,5 MB de corpo da Vercel.
- **Banco do back.** Se o back também rodar em serverless, SQLite em arquivo
  não persiste. Use um banco gerenciado (por exemplo Postgres).
- **Chave do Gemini** fica só no back, nunca no front nem em `NEXT_PUBLIC_*`.
- **Modo simulado em produção** (`USE_MOCKS=true`) serve só para demonstração:
  na Vercel os dados em memória não são confiáveis entre requisições.

## 4. O que o back-end ainda precisa garantir

O front confere a sessão, mas **não substitui** estes pontos:

- guardar a senha com hash (bcrypt ou argon2);
- token com expiração (o front trata o `401` levando ao login);
- filtrar **todas** as rotas pelo dono do token;
- limitar tentativas de login;
- validar tipo (pelos bytes) e tamanho da imagem de novo;
- nunca devolver a chave nem erros internos do Gemini ao aluno.

## 5. Checklist depois do deploy

- [ ] Cadastro e login funcionam; sair e entrar de novo também.
- [ ] Pergunta em "Nova conversa" cria a conversa e mostra pseudocódigo.
- [ ] Foto grande do celular é enviada e continua visível depois de recarregar.
- [ ] Renomear, arquivar e excluir refletem na barra lateral.
- [ ] Com dois usuários, um não abre a conversa do outro (`/chat/N` dá "não existe").
- [ ] Derrubar o back por um minuto não quebra o app (mostra aviso, não tela branca).
- [ ] Reiniciar o back (token invalida) leva ao login, em vez de ficar preso.

## 6. Cabeçalhos de segurança (opcional)

`docs/next.config.exemplo.ts.txt` traz `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy` e `Permissions-Policy`. Mescle com o seu `next.config.ts`
(mantenha o que já existe, principalmente `cacheComponents: true`).
