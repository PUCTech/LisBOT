# LisBOT: front-end

Next.js 16 (App Router) com Tailwind 4. As chamadas ao back-end partem do
servidor do Next (Server Actions e componentes de servidor), então a URL do
FastAPI e o token de login nunca chegam ao navegador.

## Rodar localmente

Requer Node.js 20.9 ou superior. Com o back-end rodando em `http://localhost:8000` (ver o README da raiz):

```bash
cd frontend
npm ci
cp .env.example .env.local   # opcional: os padrões já servem para rodar local
npm run dev
```

Abra <http://localhost:3000> e crie uma conta.

| Variável | Para que serve |
|---|---|
| `API_URL` | Endereço do FastAPI (padrão: `http://localhost:8000`). Em produção, obrigatório e com https |
| `AUTH_SECRET` | Chave que assina o cookie de sessão, com 16+ caracteres. Obrigatório em produção |
| `USE_MOCKS` | `true` liga os dados simulados em memória, sem back-end (só para demonstrar a interface; login `lisbot.demo` / `lisbot1234`) |

## Onde está cada coisa

- `src/lib/api/`: tudo que fala com o back-end (ver o README dessa pasta).
- `src/lib/auth/`: sessão por cookie httpOnly e assinado; ela vence junto com o token do back.
- `src/lib/pseudocode.ts` e `src/components/chat/PseudoCodeBlock.tsx`: desenho do
  pseudocódigo como nos slides da disciplina (caixa sólida no corpo do algoritmo,
  caixa tracejada só em bloco com mais de um comando, `senão` em linha alinhado ao `então`).
- `src/lib/session-images.ts`: o back não guarda as imagens; o navegador as
  mostra enquanto a aba estiver aberta.
- `docs/DEPLOY.md`: publicar na Vercel.

## Conferir

```bash
npx next typegen && npx tsc --noEmit
npm run lint
npm run build
```
