# One container serves the built site and the API on a single port.
# Build:  docker build -f deploy/Dockerfile -t realizable .
# Run:    docker run -p 8080:8080 -e COINGECKO_API_KEY=... realizable
FROM oven/bun:1
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080
CMD ["bun", "run", "server/index.ts"]
