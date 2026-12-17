# Image du serveur (API + site citoyens + espace agents).
FROM node:22-alpine
WORKDIR /srv
COPY package.json ./
COPY server ./server
COPY app ./app
COPY agent ./agent
ENV NODE_ENV=production PORT=3000 DB_FILE=/data/mdc.sqlite COOKIE_SECURE=1
RUN mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 3000
USER node
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
