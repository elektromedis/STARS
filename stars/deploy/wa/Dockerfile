FROM node:22-alpine
WORKDIR /wa
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY index.mjs ./
RUN mkdir -p /data && chown node:node /data
ENV NODE_ENV=production WA_DATA=/data
USER node
CMD ["node", "index.mjs"]
