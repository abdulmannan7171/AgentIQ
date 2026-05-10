# ============================================================
# Stage 1: Builder
# Install all deps + build the api-server bundle
# ============================================================
FROM node:20-slim AS builder

# Install pnpm
RUN npm install -g pnpm

WORKDIR /app

# Copy workspace config files first for better layer caching
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY tsconfig.json tsconfig.base.json ./
# Required by the root preinstall hook
COPY scripts/ ./scripts/

# Copy only the package.json files needed for the install graph
COPY artifacts/api-server/package.json ./artifacts/api-server/
COPY lib/api-zod/package.json            ./lib/api-zod/
COPY lib/db/package.json                 ./lib/db/
COPY lib/api-spec/package.json           ./lib/api-spec/

# Install all dependencies (workspace-linked)
RUN pnpm install --frozen-lockfile

# Copy source files for the packages involved in the build
COPY artifacts/api-server/ ./artifacts/api-server/
COPY lib/api-zod/           ./lib/api-zod/
COPY lib/db/                ./lib/db/
COPY lib/api-spec/          ./lib/api-spec/

# Compile → artifacts/api-server/dist/index.mjs
RUN pnpm --filter @workspace/api-server run build

# ============================================================
# Stage 2: Deploy bundle
# pnpm deploy creates a self-contained directory with only
# production npm deps (nodemailer, etc.) — no devDeps, no
# workspace source packages needed at runtime since esbuild
# already bundled them into dist/index.mjs.
# ============================================================
FROM builder AS deploy-bundle

RUN pnpm --filter @workspace/api-server deploy --prod --legacy /deploy

# The dist/ is already copied by pnpm deploy (no files field
# in package.json means all files are included), but copy
# explicitly to be safe.
RUN cp -r /app/artifacts/api-server/dist /deploy/dist

# ============================================================
# Stage 3: Runner (minimal production image)
# ============================================================
FROM node:20-slim

# esbuild-plugin-pino bakes the build-time absolute path into the
# worker references inside dist/index.mjs. The builder resolves
# workers at /app/artifacts/api-server/dist/, so the runner must
# place files at the same path to avoid MODULE_NOT_FOUND errors.
WORKDIR /app/artifacts/api-server

# Copy the self-contained deploy bundle (dist + node_modules)
COPY --from=deploy-bundle /deploy ./

EXPOSE 8080

CMD ["node", "--enable-source-maps", "dist/index.mjs"]
