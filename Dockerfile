# Tek pakette iki program: Askıda (dışarıya açık) ve TR Mock Anchor (yalnızca paketin içinden erişilir).
FROM node:24-alpine AS app
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:24-alpine AS anchor
RUN apk add --no-cache git
WORKDIR /anchor
# Denediğimiz sürüme sabitlenmiştir.
RUN git init -q . \
 && git fetch -q --depth 1 https://github.com/kaankacar/tr-mock-anchor ef3be2f7faf8573111392b8c6a589aa291216217 \
 && git checkout -q FETCH_HEAD \
 && npm ci --ignore-scripts && npm run build && npm prune --omit=dev --ignore-scripts \
 && rm -rf .git && mkdir -p data

FROM node:24-alpine
ENV NODE_ENV=production
COPY --from=anchor --chown=node:node /anchor /anchor
COPY --from=app /app /app
WORKDIR /app
USER node
CMD ["node", "deploy/start.ts"]
