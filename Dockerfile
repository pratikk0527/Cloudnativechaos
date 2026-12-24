FROM node:22-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV PORT=3000
ENV EVENT_PASS_DB=/app/data/event-pass.sqlite
ENV EVENT_PASS_UPLOADS=/app/data/uploads

EXPOSE 3000

CMD ["npm", "start"]
