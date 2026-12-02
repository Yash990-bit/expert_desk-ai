FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

COPY frontend/package.json frontend/pnpm-lock.yaml* /app/
RUN pnpm install --frozen-lockfile || pnpm install

COPY frontend /app/

EXPOSE 5173
CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "5173"]
