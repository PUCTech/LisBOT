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
