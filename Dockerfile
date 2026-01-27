# Evolution API - Dockerfile para Railway
# Otimizado para baixo consumo de memória

FROM atendai/evolution-api:v2.2.3

# Definir variáveis de ambiente padrão
ENV DOCKER_ENV=true
ENV NODE_ENV=production

# Expor porta (Railway usa PORT automaticamente)
EXPOSE 8080

# Comando de inicialização - Executa migrations antes de iniciar
CMD ["sh", "-c", "echo '🔄 Starting Prisma migrations...' && npx prisma migrate deploy && echo '✅ Migrations completed!' && echo '🚀 Starting Evolution API...' && node ./dist/main.js"]
