FROM ghcr.io/jdx/mise:2026.10.4-debian

WORKDIR /app

COPY mise.toml ./
RUN mise trust && mise install

COPY package.json bun.lock ./
RUN mise exec -- bun install --frozen-lockfile

COPY . .
RUN MISE_SOPS_STRICT=false mise exec -- bun run build:api

EXPOSE 3001

CMD ["mise", "run", "start-api"]