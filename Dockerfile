FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npx playwright install --with-deps chromium
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv && rm -rf /var/lib/apt/lists/*
COPY agent/requirements-lock.txt agent/requirements-lock.txt
RUN python3 -m venv /app/.venv && /app/.venv/bin/pip install --no-cache-dir -r agent/requirements-lock.txt
COPY . .
RUN npm run build
ENV HANDOFFPROOF_BIND=0.0.0.0 PORT=4387
EXPOSE 4387
CMD ["sh", "scripts/start-container.sh"]
