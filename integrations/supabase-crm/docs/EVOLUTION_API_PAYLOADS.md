# Evolution API - Payloads e Endpoints para Integração CRM

## Variáveis de Ambiente (Supabase Secrets)

```env
EVOLUTION_API_URL=https://seu-evolution.up.railway.app
EVOLUTION_API_KEY=sua-api-key-global
EVOLUTION_INSTANCE_NAME=divus-central
EVOLUTION_WEBHOOK_SECRET=uma-secret-para-validar-webhooks
```

---

## Endpoints Principais

### 1. Criar Instância (Conectar)

```http
POST /instance/create
Headers:
  apikey: {EVOLUTION_API_KEY}
Content-Type: application/json

Body:
{
  "instanceName": "divus-central",
  "integration": "WHATSAPP_BAILEYS",
  "qrcode": true,
  "webhook": {
    "enabled": true,
    "url": "https://SEU-PROJETO.supabase.co/functions/v1/evolution-whatsapp-webhook",
    "events": [
      "MESSAGES_UPSERT",
      "MESSAGES_UPDATE",
      "CONNECTION_UPDATE",
      "SEND_MESSAGE"
    ],
    "headers": {
      "x-webhook-secret": "sua-secret"
    }
  }
}

Response (200):
{
  "instance": {
    "instanceName": "divus-central",
    "instanceId": "uuid",
    "status": "created"
  },
  "hash": {
    "apikey": "token-da-instancia"
  },
  "qrcode": {
    "code": "2@ABC123...",
    "base64": "data:image/png;base64,..."
  }
}
```

### 2. Verificar Status da Conexão

```http
GET /instance/connectionState/{instanceName}
Headers:
  apikey: {EVOLUTION_API_KEY}

Response (200):
{
  "instance": {
    "instanceName": "divus-central",
    "state": "open"  // "open" | "connecting" | "close"
  }
}
```

### 3. Obter QR Code

```http
GET /instance/connect/{instanceName}
Headers:
  apikey: {EVOLUTION_API_KEY}

Response (200):
{
  "code": "2@ABC123...",
  "base64": "data:image/png;base64,..."
}
```

### 4. Enviar Mensagem de Texto

```http
POST /message/sendText/{instanceName}
Headers:
  apikey: {EVOLUTION_API_KEY}
Content-Type: application/json

Body:
{
  "number": "5511999999999",
  "text": "Olá! Esta é uma mensagem de teste."
}

Response (200):
{
  "key": {
    "remoteJid": "5511999999999@s.whatsapp.net",
    "fromMe": true,
    "id": "3EB0A7B4C6D8E9F0"
  },
  "message": {
    "conversation": "Olá! Esta é uma mensagem de teste."
  },
  "messageTimestamp": 1706547600,
  "status": "PENDING"
}
```

### 5. Enviar Mídia (Imagem/Vídeo/Documento)

```http
POST /message/sendMedia/{instanceName}
Headers:
  apikey: {EVOLUTION_API_KEY}
Content-Type: application/json

Body:
{
  "number": "5511999999999",
  "mediatype": "image",  // "image" | "video" | "audio" | "document"
  "mimetype": "image/jpeg",
  "caption": "Legenda opcional",
  "media": "data:image/jpeg;base64,/9j/4AAQ..."  // ou URL
}

Response (200):
{
  "key": {
    "remoteJid": "5511999999999@s.whatsapp.net",
    "fromMe": true,
    "id": "3EB0A7B4C6D8E9F1"
  },
  "message": {
    "imageMessage": {
      "mimetype": "image/jpeg",
      "caption": "Legenda opcional"
    }
  }
}
```

### 6. Enviar Áudio (PTT - Push to Talk)

```http
POST /message/sendWhatsAppAudio/{instanceName}
Headers:
  apikey: {EVOLUTION_API_KEY}
Content-Type: application/json

Body:
{
  "number": "5511999999999",
  "audio": "data:audio/ogg;base64,..."
}
```

### 7. Logout (Desconectar)

```http
DELETE /instance/logout/{instanceName}
Headers:
  apikey: {EVOLUTION_API_KEY}

Response (200):
{
  "status": "SUCCESS",
  "error": false,
  "response": {
    "message": "Instance logged out"
  }
}
```

---

## Payloads do Webhook (Evolution → CRM)

### MESSAGES_UPSERT (Mensagem Recebida/Enviada)

```json
{
  "event": "MESSAGES_UPSERT",
  "instance": "divus-central",
  "destination": "https://seu-supabase.co/functions/v1/evolution-whatsapp-webhook",
  "date_time": "2024-01-29T15:30:00.000Z",
  "server_url": "https://seu-evolution.up.railway.app",
  "apikey": "token-da-instancia",
  "data": {
    "key": {
      "remoteJid": "5511999999999@s.whatsapp.net",
      "fromMe": false,
      "id": "3EB0A7B4C6D8E9F0"
    },
    "pushName": "Nome do Contato",
    "message": {
      "conversation": "Olá, tudo bem?"
    },
    "messageType": "conversation",
    "messageTimestamp": 1706547600,
    "source": "android",
    "instanceId": "uuid-da-instancia"
  }
}
```

#### Tipos de Mensagem no payload `data.message`:

**Texto simples:**
```json
{
  "conversation": "Texto da mensagem"
}
```

**Imagem:**
```json
{
  "imageMessage": {
    "url": "https://...",
    "mimetype": "image/jpeg",
    "caption": "Legenda",
    "fileSha256": "...",
    "fileLength": 12345,
    "mediaKey": "..."
  }
}
```

**Vídeo:**
```json
{
  "videoMessage": {
    "url": "https://...",
    "mimetype": "video/mp4",
    "caption": "Legenda",
    "seconds": 30
  }
}
```

**Áudio:**
```json
{
  "audioMessage": {
    "url": "https://...",
    "mimetype": "audio/ogg; codecs=opus",
    "seconds": 15,
    "ptt": true
  }
}
```

**Documento:**
```json
{
  "documentMessage": {
    "url": "https://...",
    "mimetype": "application/pdf",
    "fileName": "documento.pdf",
    "fileLength": 54321
  }
}
```

**Sticker:**
```json
{
  "stickerMessage": {
    "url": "https://...",
    "mimetype": "image/webp"
  }
}
```

---

### MESSAGES_UPDATE (Status da Mensagem)

```json
{
  "event": "MESSAGES_UPDATE",
  "instance": "divus-central",
  "data": {
    "key": {
      "remoteJid": "5511999999999@s.whatsapp.net",
      "fromMe": true,
      "id": "3EB0A7B4C6D8E9F0"
    },
    "update": {
      "status": 3
    }
  }
}
```

**Valores de status:**
| Valor | Significado |
|-------|-------------|
| 1 | PENDING |
| 2 | SENT (SERVER_ACK) |
| 3 | DELIVERED (DELIVERY_ACK) |
| 4 | READ (READ) |
| 5 | PLAYED (para áudio) |

---

### CONNECTION_UPDATE (Status da Conexão)

```json
{
  "event": "CONNECTION_UPDATE",
  "instance": "divus-central",
  "data": {
    "state": "open",
    "statusReason": 200
  }
}
```

**Valores de state:**
| state | Significado |
|-------|-------------|
| `open` | Conectado |
| `connecting` | Conectando (QR code disponível) |
| `close` | Desconectado |

---

### SEND_MESSAGE (Confirmação de Envio)

```json
{
  "event": "SEND_MESSAGE",
  "instance": "divus-central",
  "data": {
    "key": {
      "remoteJid": "5511999999999@s.whatsapp.net",
      "fromMe": true,
      "id": "3EB0A7B4C6D8E9F0"
    },
    "message": {
      "conversation": "Mensagem enviada"
    },
    "messageTimestamp": 1706547600,
    "status": "PENDING"
  }
}
```

---

## Mapeamento Evolution → CRM

### Conversão de remoteJid para E164

```typescript
function jidToE164(jid: string): string {
  // "5511999999999@s.whatsapp.net" → "+5511999999999"
  const number = jid.split('@')[0];
  return `+${number}`;
}

function e164ToJid(e164: string): string {
  // "+5511999999999" → "5511999999999"
  return e164.replace(/\D/g, '');
}
```

### Mapeamento de Campos

| Evolution API | CRM (messages) |
|---------------|----------------|
| `data.key.id` | `source_reference_id` |
| `data.key.remoteJid` | `from_e164` / `to_e164` (convertido) |
| `data.key.fromMe` | `direction` (false=inbound, true=outbound) |
| `data.message.conversation` | `body` |
| `data.pushName` | Nome para criar contato |
| `data.messageTimestamp` | `sent_at` / `received_at` |
| `instance` | Usado para buscar sessão |
| `event` | Determina ação (upsert, update, etc) |

### Mapeamento de Mídia

| Evolution API | CRM (messages) |
|---------------|----------------|
| `imageMessage` | `media_type: 'image'` |
| `videoMessage` | `media_type: 'video'` |
| `audioMessage` (ptt=true) | `media_type: 'ptt'` |
| `audioMessage` (ptt=false) | `media_type: 'audio'` |
| `documentMessage` | `media_type: 'document'` |
| `stickerMessage` | `media_type: 'sticker'` |

### Mapeamento de Status

| Evolution status | CRM status |
|------------------|------------|
| 1 (PENDING) | `sent` |
| 2 (SERVER_ACK) | `sent` |
| 3 (DELIVERY_ACK) | `delivered` |
| 4 (READ) | `read` |
| 5 (PLAYED) | `read` |
