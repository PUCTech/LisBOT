# Conectar ao FastAPI e publicar na Vercel

No ar em <https://lis-bot-beta.vercel.app>. A API fica no Render; a
configuração dela está na seção "Deploy" do README da raiz.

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
- **Tempo de resposta.** O Gemini pode demorar. O front espera até 240 s
  (`API_TIMEOUT_MS` em `config.ts`) e o layout declara `maxDuration = 240`.
  O plano grátis da Vercel permite até 300 s com Fluid compute (o padrão em
  projetos novos); sem ele, o limite é menor: reduza os dois valores e o
  `GEMINI_DEADLINE_MS` do back, que precisa ficar abaixo deles.
- **Tamanho dos anexos.** O navegador reduz a foto para até 900 KB; o PDF vai
  como está, até 3 MB. O corpo da Server Action aceita até 4 MB (`next.config.ts`),
  abaixo do limite de 4,5 MB por requisição da Vercel.
- **Chave do Gemini** fica só no back, nunca no front nem em `NEXT_PUBLIC_*`.
- **Modo simulado em produção** (`USE_MOCKS=true`) serve só para demonstração:
  na Vercel os dados em memória não são confiáveis entre requisições.

## 4. Segurança no back-end

O front confere a sessão, mas a proteção de verdade fica no back. Situação atual:

- [x] senha guardada com hash (argon2);
- [x] token com expiração (o front trata o `401` levando ao login);
- [x] todas as rotas filtradas pelo dono do token (a conversa de outro usuário dá `404`);
- [x] tipo (pelos bytes) e tamanho do anexo (imagem ou PDF) conferidos de novo;
- [x] a chave e os erros internos do Gemini nunca chegam ao aluno;
- [x] tentativas de login limitadas: 5 senhas erradas por login em 15 minutos bloqueiam aquele login (`429`). A contagem fica na memória do processo, então vale para um processo só do back.

## 5. Checklist depois do deploy

- [ ] Cadastro e login funcionam; sair e entrar de novo também.
- [ ] Pergunta em "Nova conversa" cria a conversa e mostra pseudocódigo.
- [ ] Foto grande do celular é enviada e respondida; depois de recarregar, aparece "Imagem (não salva)".
- [ ] Arquivar move a conversa para "Arquivadas" na barra lateral.
- [ ] Com dois usuários, um não abre a conversa do outro (`/chat/N` dá "não existe").
- [ ] Derrubar o back por um minuto não quebra o app (mostra aviso, não tela branca).
- [ ] Reiniciar o back (token invalida) leva ao login, em vez de ficar preso.

## 6. Cabeçalhos de segurança (opcional)

`docs/next.config.exemplo.ts.txt` traz `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy` e `Permissions-Policy`. Mescle com o seu `next.config.ts`
(mantenha o que já existe, principalmente `cacheComponents: true`).
