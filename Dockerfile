FROM node:22-alpine

WORKDIR /app

# Install deps first so re-building the image on source-only changes stays cheap.
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY server.js ./

ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.js"]
