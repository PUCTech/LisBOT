# Front-end do LisBOT (Next.js). Usado pelo docker-compose.yml da raiz.

# 1. Dependências, instaladas exatamente como no package-lock.json.
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# 2. Build de produção.
FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm prune --omit=dev

# 3. Só o necessário para rodar. O next.config.ts precisa vir junto: sem ele o
#    next start roda sem o cacheComponents do build e as páginas de quem está
#    logado dão erro 500.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/package.json /app/next.config.ts ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
USER node

EXPOSE 3000
# API_URL e AUTH_SECRET vêm do docker-compose.yml.
CMD ["npx", "next", "start", "-p", "3000"]
