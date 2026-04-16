FROM oven/bun:1.2 AS base
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages/ ./packages/
COPY apps/realtime/ ./apps/realtime/

RUN bun install --frozen-lockfile

WORKDIR /app/apps/realtime
EXPOSE 3002
CMD ["bun", "src/index.ts"]
