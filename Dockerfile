# Bariatu Racer: game page and race server in one small container. Nothing to install, nothing to build.
FROM node:22-alpine
WORKDIR /app
COPY site ./site
COPY server/server.mjs ./server/server.mjs
COPY server/data ./server/data
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=4s CMD wget -qO- http://127.0.0.1:$PORT/health || exit 1
CMD ["node", "server/server.mjs"]
