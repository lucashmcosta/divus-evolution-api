# Evolution API - Dockerfile para Railway
# Otimizado para baixo consumo de memória

FROM atendai/evolution-api:v2.2.3

# Definir variáveis de ambiente padrão
ENV DOCKER_ENV=true
ENV NODE_ENV=production

# Expor porta (Railway usa PORT automaticamente)
EXPOSE 8080

CMD ["sh", "-c", "echo '=== Syncing database schema ===' && npx prisma db push --accept-data-loss 2>&1 && echo '=== Schema synced ===' && echo '=== Starting Evolution API ===' && node ./dist/main.js"]
