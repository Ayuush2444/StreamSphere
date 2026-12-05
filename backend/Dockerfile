FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --workspace @streamsphere/api --include-workspace-root=false
COPY backend/ backend/
COPY database/ database/
COPY documentation/openapi.json documentation/
USER node
CMD ["node","backend/server.mjs"]
