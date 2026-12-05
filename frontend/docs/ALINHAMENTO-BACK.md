# Alinhamento do front com o back (branch `feat/gemini-rag`)

## Estado do back-end hoje

Só existe **uma rota de chat**:

| Rota | Corpo | Resposta |
|---|---|---|
| `POST /chat/perguntar` | `{ "texto": "..." }` | `{ "role": 1, "content": "..." }` |
| `GET /health` | – | `{ "status": "ok" }` |

Erros: `503` (Gemini sobrecarregado, com mensagem em português) e `502` (erro na
chamada ao Gemini). **Não existem ainda:** login/cadastro, conversas, histórico,
renomear/arquivar/excluir e imagem. O `Conversation`/`User`/`Interaction` do
domínio e a tabela `Conversa` existem, mas nenhuma rota os usa.

## Como o front se alinhou: modo híbrido

```
USE_MOCKS=true
CHAT_FROM_BACKEND=true
API_URL=http://localhost:8000      # Render, em produção (https)
```

- A **resposta** vem do back real (`src/lib/api/backend-chat.ts`).
- **Contas, conversas e histórico** continuam simulados no servidor do Next
  (em memória: somem ao reiniciar). Entre com `lisbot.demo` / `lisbot1234` ou
  crie uma conta.
- **Imagem desligada**: o botão some e o servidor recusa (o back não aceita
  imagem). Volta sozinha com `USE_MOCKS=false`.
- Erros do FastAPI viram mensagens para o aluno: `503` mostra a mensagem do
  back; `502` e `5xx` mostram texto genérico (o `502` do back traz o texto cru
  do Gemini, que pode expor detalhes internos).
- Em produção, `CHAT_FROM_BACKEND=true` sem `API_URL` impede o servidor de
  iniciar, com mensagem clara.

Quando o back tiver as rotas de `src/lib/api/README.md`, troque para
`USE_MOCKS=false` e rode `node scripts/check-backend.mjs <url>`.

## O que precisa mudar NO BACK (o front não resolve)

1. **Formato do pseudocódigo (o mais importante).** O prompt
   (`conhecimento/metodologia.md`) ainda tem os campos `[NOME]` e `[COLAR AQUI...]`
   e não diz ao Gemini como formatar. O front só desenha o cartão de pseudocódigo
   se a resposta vier em bloco cercado com a linguagem `pseudocodigo`. Sem isso o
   aluno vê um bloco de código comum. Cole em `metodologia.md`:

   ````
   # Formato da resposta
   - Todo pseudocódigo vai em bloco cercado, com a linguagem `pseudocodigo` e um
     rótulo curto depois dela. Exemplo:

     ```pseudocodigo Soma de 1 até n
     s ← 0
     para i de 1 até n repita
       s ← s + i
     ```

   - O pseudocódigo da disciplina NÃO usa palavras de fechamento: nada de
     `fimse`, `fimpara`, `fimenquanto`. O bloco é indicado só pela indentação
     (2 espaços por nível).
   - Atribuição com `←`; estruturas `para k de 1 até n repita`,
     `para j de n até k (passo -1) repita`, `enquanto ... repita`,
     `se ... então` / `senão`; entrada e saída com `leia(...)` e `imprima(...)`.
   - Responda em português. Texto explicativo em markdown, fora do bloco.
   ````

2. **Memória da conversa.** `/chat/perguntar` recebe só o texto: perguntas de
   continuação ("e se for decrescente?") chegam sem contexto. Sugestão: aceitar
   também `historico: [{role, content}]` (últimas 6 mensagens) e repassar ao
   Gemini. Quando existir, o front passa a enviar.
3. **Resposta vazia** (`.text` do Gemini é `None`, por exemplo quando bloqueada)
   vira `500` por falha de validação do `Message`. Devolver `502` com mensagem
   amigável.
4. **Tempo.** O front espera 60 s. No back, o pior caso é 30 s × 2 tentativas ×
   cada modelo da lista `GEMINI_MODELS` (4 modelos = muito mais que 60 s).
   Reduza a lista ou o timeout total.
5. **CORS.** `allow_origins=["http://localhost:3000 "]` tem um **espaço no fim**,
   então não casaria. Não afeta o front (as chamadas partem do servidor do
   Next), mas vale corrigir se um dia o navegador chamar o back.
6. **Login, conversas e imagem**: rotas em `src/lib/api/README.md`.
7. `requirements.txt`: o comentário na mesma linha do `opentelemetry-api==...`
   é aceito pelo pip, mas o arquivo não termina com quebra de linha.

## Testar sem chave do Gemini

`backend-contract/run_back_com_gemini_falso.py` sobe o **back real** trocando só a
chamada ao Gemini:

```bash
BACK_SRC=/caminho/LisBOT/backend/src python backend-contract/run_back_com_gemini_falso.py
```

Gatilhos na pergunta: `#503`, `#502`, `#vazio`, `#lento`.
