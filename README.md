# Evolution API - Divus Legal

API de WhatsApp usando Evolution API v2 para substituir o WPPConnect.

## 🚀 Deploy no Railway

### Passo 1: Criar Redis no Railway

1. No Railway, clique em **"New"** → **"Database"** → **"Add Redis"**
2. Após criar, copie a **REDIS_URL** (formato: `redis://default:xxx@xxx.railway.internal:6379`)

### Passo 2: Criar PostgreSQL no Railway (se não tiver)

1. No Railway, clique em **"New"** → **"Database"** → **"Add PostgreSQL"**
2. Copie a **DATABASE_URL** (formato: `postgresql://xxx:xxx@xxx.railway.internal:5432/railway`)

### Passo 3: Deploy da Evolution API

1. No Railway, clique em **"New"** → **"GitHub Repo"**
2. Selecione este repositório: `divus-evolution-api`
3. Configure as variáveis de ambiente (veja abaixo)
4. Deploy!

### Variáveis de Ambiente Obrigatórias

```env
# Servidor
SERVER_URL=https://sua-url.up.railway.app
SERVER_PORT=8080

# Autenticação (TROQUE POR UMA CHAVE SEGURA!)
AUTHENTICATION_API_KEY=divus-evolution-key-2024
AUTHENTICATION_TYPE=apikey
AUTHENTICATION_EXPOSE_IN_FETCH_INSTANCES=true

# PostgreSQL (copie do Railway)
DATABASE_ENABLED=true
DATABASE_PROVIDER=postgresql
DATABASE_CONNECTION_URI=postgresql://xxx:xxx@xxx:5432/railway

# Redis (copie do Railway)
CACHE_REDIS_ENABLED=true
CACHE_REDIS_URI=redis://default:xxx@xxx:6379
CACHE_REDIS_PREFIX_KEY=evolution_divus
CACHE_REDIS_SAVE_INSTANCES=true
CACHE_LOCAL_ENABLED=false

# Instâncias
DEL_INSTANCE=false
INSTANCE_MODE=server
QRCODE_LIMIT=60

# Armazenamento
STORE_MESSAGES=true
STORE_MESSAGE_UP=true
STORE_CONTACTS=true
STORE_CHATS=true

# Logs
LOG_LEVEL=WARN
LOG_BAILEYS=error
```

## 📱 Uso da API

### Base URL
```
https://sua-url.up.railway.app
```

### Autenticação
Todas as requisições precisam do header:
```
apikey: sua-chave-api
```

---

## 🔄 Mapeamento WPPConnect → Evolution API

### Criar/Conectar Instância

**WPPConnect (antigo):**
```bash
POST /api/{session}/start-session
```

**Evolution API (novo):**
```bash
POST /instance/create
{
  "instanceName": "divus-central",
  "qrcode": true,
  "integration": "WHATSAPP-BAILEYS",
  "webhook": {
    "url": "https://seu-webhook.com/evolution",
    "byEvents": false,
    "base64": false,
    "events": [
      "MESSAGES_UPSERT",
      "MESSAGES_UPDATE",
      "CONNECTION_UPDATE",
      "CALL"
    ]
  }
}
```

### Obter QR Code

**WPPConnect (antigo):**
```bash
GET /api/{session}/qrcode
```

**Evolution API (novo):**
```bash
GET /instance/connect/{instanceName}
```

### Status da Conexão

**WPPConnect (antigo):**
```bash
GET /api/{session}/status
```

**Evolution API (novo):**
```bash
GET /instance/connectionState/{instanceName}
```

### Enviar Mensagem de Texto

**WPPConnect (antigo):**
```bash
POST /api/{session}/sendText
{
  "phone": "5511999999999",
  "message": "Olá!"
}
```

**Evolution API (novo):**
```bash
POST /message/sendText/{instanceName}
{
  "number": "5511999999999",
  "text": "Olá!"
}
```

### Enviar Imagem

**WPPConnect (antigo):**
```bash
POST /api/{session}/send-image
{
  "phone": "5511999999999",
  "base64": "data:image/png;base64,...",
  "filename": "imagem.png",
  "caption": "Legenda"
}
```

**Evolution API (novo):**
```bash
POST /message/sendMedia/{instanceName}
{
  "number": "5511999999999",
  "mediatype": "image",
  "media": "data:image/png;base64,...",
  "caption": "Legenda",
  "fileName": "imagem.png"
}
```

### Enviar Documento/Arquivo

**WPPConnect (antigo):**
```bash
POST /api/{session}/send-file
```

**Evolution API (novo):**
```bash
POST /message/sendMedia/{instanceName}
{
  "number": "5511999999999",
  "mediatype": "document",
  "media": "data:application/pdf;base64,...",
  "caption": "Contrato",
  "fileName": "contrato.pdf"
}
```

### Enviar Áudio/Voz

**WPPConnect (antigo):**
```bash
POST /api/{session}/send-voice
```

**Evolution API (novo):**
```bash
POST /message/sendWhatsAppAudio/{instanceName}
{
  "number": "5511999999999",
  "audio": "data:audio/ogg;base64,..."
}
```

### Logout/Desconectar

**WPPConnect (antigo):**
```bash
POST /api/{session}/logout
```

**Evolution API (novo):**
```bash
DELETE /instance/logout/{instanceName}
```

### Listar Instâncias

**WPPConnect (antigo):**
```bash
GET /api/sessions
```

**Evolution API (novo):**
```bash
GET /instance/fetchInstances
```

---

## 📨 Estrutura do Webhook

### Mensagem Recebida (MESSAGES_UPSERT)

```json
{
  "event": "messages.upsert",
  "instance": "divus-central",
  "data": {
    "key": {
      "remoteJid": "5511999999999@s.whatsapp.net",
      "fromMe": false,
      "id": "ABC123"
    },
    "pushName": "Nome do Contato",
    "message": {
      "conversation": "Texto da mensagem"
    },
    "messageType": "conversation",
    "messageTimestamp": 1234567890
  }
}
```

### Status da Conexão (CONNECTION_UPDATE)

```json
{
  "event": "connection.update",
  "instance": "divus-central",
  "data": {
    "state": "open",
    "statusReason": 200
  }
}
```

### Chamada Recebida (CALL)

```json
{
  "event": "call",
  "instance": "divus-central",
  "data": {
    "id": "call-id",
    "from": "5511999999999@s.whatsapp.net",
    "status": "ringing",
    "isVideo": false
  }
}
```

---

## 🔧 Troubleshooting

### Erro: "Instance not found"
A instância ainda não foi criada. Use `/instance/create` primeiro.

### Erro: "Unauthorized"
Verifique se o header `apikey` está correto.

### QR Code não aparece
1. Verifique se Redis está rodando
2. Verifique logs no Railway
3. Tente deletar a instância e criar novamente

### Mensagens não chegam no webhook
1. Verifique se a URL do webhook está acessível publicamente
2. Verifique se os eventos estão configurados corretamente
3. Olhe os logs para erros de conexão

---

## 📊 Vantagens sobre WPPConnect

| Aspecto | WPPConnect | Evolution API |
|---------|------------|---------------|
| RAM por sessão | 500MB-1GB | 50-150MB |
| Reconexão | Manual | Automática |
| Fila de mensagens | Não tem | Redis nativo |
| Multi-sessão | Manual | Nativo |
| Estabilidade | Média | Alta |
| "No LID for user" | Frequente | Tratado |

---

## 📞 Suporte

Documentação oficial: https://doc.evolution-api.com/v2
