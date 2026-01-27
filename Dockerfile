# Evolution API - Dockerfile para Railway
# Otimizado para baixo consumo de memória

FROM atendai/evolution-api:v2.3.7

# Definir variáveis de ambiente padrão
ENV DOCKER_ENV=true
ENV NODE_ENV=production
ENV TZ=America/Sao_Paulo

# Expor porta (Railway usa PORT automaticamente)
EXPOSE 8080

# Sync schema, generate client, start app
CMD ["sh", "-c", "echo '=== Syncing database schema ===' && npx prisma db push --accept-data-loss 2>&1 && echo '=== Generating Prisma client ===' && npx prisma generate && echo '=== Starting Evolution API ===' && npm run start:prod"]
