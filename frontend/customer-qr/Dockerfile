# syntax=docker/dockerfile:1
FROM node:22-alpine
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.6.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/packages/constants/package.json ./backend/packages/constants/package.json
COPY backend/packages/types/package.json ./backend/packages/types/package.json
COPY backend/packages/validators/package.json ./backend/packages/validators/package.json
COPY frontend/customer-qr/package.json ./frontend/customer-qr/package.json
RUN pnpm install --frozen-lockfile --filter @rms/customer-qr...

COPY backend/packages ./backend/packages
COPY frontend/customer-qr ./frontend/customer-qr
ENV NODE_ENV=production
ARG API_INTERNAL_URL=http://api:5000
ENV API_INTERNAL_URL=$API_INTERNAL_URL
RUN pnpm run build:packages && pnpm --filter @rms/customer-qr build

EXPOSE 3001
CMD ["pnpm", "--filter", "@rms/customer-qr", "start"]
