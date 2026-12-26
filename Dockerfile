FROM oven/bun:1.4.5-alpine AS builder
WORKDIR /build

COPY package.json bun.lock bunfig.toml turbo.json ./
COPY apps/api ./apps/api
COPY packages ./packages

RUN bun install
RUN cd packages/database && bunx prisma generate
RUN bunx turbo run build --filter=api

FROM oven/bun:1.4.5-alpine AS runner
WORKDIR /build

# Preserve exact directory structure so relative symlinks resolve correctly:
# apps/api/node_modules/express -> ../../../node_modules/.bun/express@.../
# apps/api/node_modules/@repo/database -> ../../../../packages/database
COPY --from=builder /build/apps/api/dist/server.js ./apps/api/dist/
COPY --from=builder /build/apps/api/package.json ./apps/api/
COPY --from=builder /build/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /build/node_modules/.bun ./node_modules/.bun
COPY --from=builder /build/packages/database ./packages/database

WORKDIR /build/apps/api

EXPOSE 8080
ENV PORT=8080
ENV NODE_ENV=production

CMD ["bun", "run", "dist/server.js"]
