# Imagem do app para Cloud Run (ou qualquer hospedagem que rode contêiner).
# As variáveis (.env) são passadas na hospedagem, nunca gravadas aqui.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=8080 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# planilha de exemplo: usada só quando GOOGLE_SHEETS_ID não está definido
COPY --from=build /app/data ./data
RUN mkdir -p .data && chown -R node:node /app
USER node
EXPOSE 8080
CMD ["node", "server.js"]
