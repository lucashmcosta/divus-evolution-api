# Evolution API - Dockerfile para Railway
# Otimizado para baixo consumo de memória

FROM atendai/evolution-api:v2.2.3

# Definir variáveis de ambiente padrão
ENV DOCKER_ENV=true
ENV NODE_ENV=production

# Expor porta (Railway usa PORT automaticamente)
EXPOSE 8080

# Sobrescrever o entrypoint da imagem base
ENTRYPOINT []

# Comando de inicialização - Executa migrations antes de iniciar
CMD ["sh", "-c", "echo '[MIGRATIONS] Starting...' && npx prisma migrate deploy && echo '[MIGRATIONS] Done!' && echo '[API] Starting Evolution API...' && node ./dist/main.js"]
