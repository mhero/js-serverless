FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN mkdir -p .data && chown node:node .data
USER node
ENV HOST=0.0.0.0
EXPOSE 3000
CMD ["node", "local/server.js"]
