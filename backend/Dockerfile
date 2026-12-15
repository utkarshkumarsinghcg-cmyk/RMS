# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.6.0 --activate
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/package.json
COPY backend/packages/constants/package.json ./backend/packages/constants/package.json
COPY backend/packages/types/package.json ./backend/packages/types/package.json
COPY backend/packages/validators/package.json ./backend/packages/validators/package.json
COPY backend/packages/config/package.json ./backend/packages/config/package.json
RUN pnpm install --frozen-lockfile --filter @rms/api...

COPY backend ./backend
RUN pnpm run build:packages && pnpm --filter @rms/api build
RUN pnpm --filter @rms/api deploy --prod --legacy /prod/api

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /prod/api ./
COPY --from=build /app/backend/dist ./dist
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-5000}/health || exit 1
CMD ["node", "dist/server.js"]
