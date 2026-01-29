# PROMPT PARA O LOVABLE

Copie e cole este prompt no Lovable para implementar a integração com Evolution API.

---

## PROMPT:

```
Preciso adicionar suporte ao Evolution API como provider alternativo ao WPPConnect para a sessão compartilhada de WhatsApp. Vou manter os dois providers disponíveis (opção de escolher).

## O QUE PRECISA SER FEITO:

### 1. MIGRAÇÃO SQL
Execute no SQL Editor:

```sql
-- Adicionar provider na sessão compartilhada
ALTER TABLE shared_whatsapp_session
ADD COLUMN IF NOT EXISTS provider text DEFAULT 'wppconnect';

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_shared_whatsapp_session_provider
ON shared_whatsapp_session(provider);
```

### 2. SECRETS NO SUPABASE
Adicionar em Project Settings > Edge Functions > Secrets:

- `EVOLUTION_API_URL` = URL do Evolution API no Railway
- `EVOLUTION_API_KEY` = API key do Evolution
- `EVOLUTION_INSTANCE_NAME` = divus-central (ou outro nome)
- `EVOLUTION_WEBHOOK_SECRET` = uma secret aleatória para validar webhooks

### 3. EDGE FUNCTION: evolution-whatsapp-webhook
Criar nova edge function que recebe webhooks do Evolution API.

**Config:** `verify_jwt = false`

**Eventos a processar:**
- `MESSAGES_UPSERT` → Salvar mensagem em `messages` com `provider: 'evolution'`, `source: 'evolution_shared'`
- `MESSAGES_UPDATE` → Atualizar status da mensagem (delivered/read)
- `CONNECTION_UPDATE` → Atualizar `shared_whatsapp_session.status`

**Mapeamento de payload Evolution → CRM:**
- `data.key.remoteJid` (ex: "5511999999999@s.whatsapp.net") → converter para E164 (`+5511999999999`)
- `data.key.fromMe` → `direction` (false=inbound, true=outbound)
- `data.key.id` → `source_reference_id`
- `data.message.conversation` → `body`
- `data.pushName` → nome para criar contato
- `instance` → buscar sessão em `shared_whatsapp_session` where `session_name = instance AND provider = 'evolution'`

**Para mensagens inbound:**
1. Buscar contato por telefone em `contact_phones` e `contacts.primary_phone`
2. Se não existir, criar Contact + Deal automaticamente (igual WPPConnect)
3. Inserir em `messages`

**Tipos de mídia:**
- `data.message.imageMessage` → `media_type: 'image'`
- `data.message.videoMessage` → `media_type: 'video'`
- `data.message.audioMessage` → `media_type: 'ptt'` se `ptt=true`, senão `'audio'`
- `data.message.documentMessage` → `media_type: 'document'`

### 4. EDGE FUNCTION: evolution-whatsapp
Criar nova edge function para envio e gerenciamento.

**Config:** `verify_jwt = true`

**Actions:**

| action | Descrição | Endpoint Evolution |
|--------|-----------|-------------------|
| `sendShared` | Enviar texto | POST /message/sendText/{instance} |
| `sendMediaShared` | Enviar mídia | POST /message/sendMedia/{instance} |
| `checkSharedStatus` | Verificar conexão | GET /instance/connectionState/{instance} |
| `startSharedSession` | Criar/conectar | POST /instance/create |
| `disconnectShared` | Desconectar | DELETE /instance/logout/{instance} |
| `getQrCode` | Obter QR | GET /instance/connect/{instance} |

**Exemplo de envio de texto:**
```typescript
// Recebe do CRM:
{ action: 'sendShared', to: '+5511999999999', body: 'Mensagem', contactId, leadId }

// Chama Evolution:
POST ${EVOLUTION_API_URL}/message/sendText/${EVOLUTION_INSTANCE_NAME}
Headers: { apikey: EVOLUTION_API_KEY }
Body: { number: '5511999999999', text: 'Mensagem' }

// Salva em messages:
{
  provider: 'evolution',
  source: 'evolution_shared',
  direction: 'outbound',
  sent_by_app_user_id: user.id,
  ...
}
```

**Ao criar instância (startSharedSession):**
Configurar webhook apontando para `${SUPABASE_URL}/functions/v1/evolution-whatsapp-webhook`

### 5. AJUSTAR UI - Seletor de Provider

Na tela de configuração da sessão compartilhada (onde mostra QR code e status), adicionar:

1. **Dropdown para selecionar provider:**
   - Opções: "WPPConnect" | "Evolution API"
   - Salvar em `shared_whatsapp_session.provider`

2. **Ao selecionar Evolution:**
   - Usar `evolution-whatsapp` para actions
   - Mostrar QR code do Evolution

3. **Ao selecionar WPPConnect:**
   - Manter comportamento atual
   - Usar `wppconnect-whatsapp` para actions

### 6. AJUSTAR ENVIO DE MENSAGENS

No hook `useConversationMessages` (ou onde envia mensagens), verificar provider antes de enviar:

```typescript
// Buscar sessão compartilhada
const { data: session } = await supabase
  .from('shared_whatsapp_session')
  .select('provider')
  .eq('is_active', true)
  .single()

// Escolher função baseado no provider
const functionName = session?.provider === 'evolution'
  ? 'evolution-whatsapp'
  : 'wppconnect-whatsapp'

await supabase.functions.invoke(functionName, {
  body: { action: 'sendShared', to, body, contactId, leadId }
})
```

## IMPORTANTE:

1. NÃO modificar as edge functions do WPPConnect (`wppconnect-whatsapp` e `wppconnect-whatsapp-webhook`)
2. Manter compatibilidade total com sessões WPPConnect existentes
3. O campo `provider` na tabela `shared_whatsapp_session` determina qual sistema usar
4. Mensagens com `provider: 'evolution'` vieram do Evolution API
5. Mensagens com `provider: 'wppconnect'` vieram do WPPConnect

## PAYLOADS DO EVOLUTION API

### Webhook MESSAGES_UPSERT (mensagem recebida):
```json
{
  "event": "MESSAGES_UPSERT",
  "instance": "divus-central",
  "data": {
    "key": {
      "remoteJid": "5511999999999@s.whatsapp.net",
      "fromMe": false,
      "id": "ABC123"
    },
    "pushName": "Nome do Cliente",
    "message": {
      "conversation": "Olá!"
    },
    "messageTimestamp": 1706547600
  }
}
```

### Webhook CONNECTION_UPDATE:
```json
{
  "event": "CONNECTION_UPDATE",
  "instance": "divus-central",
  "data": {
    "state": "open"  // "open" | "connecting" | "close"
  }
}
```

### Webhook MESSAGES_UPDATE (status):
```json
{
  "event": "MESSAGES_UPDATE",
  "instance": "divus-central",
  "data": {
    "key": { "id": "ABC123" },
    "update": { "status": 3 }
  }
}
```

Status: 1=pending, 2=sent, 3=delivered, 4=read, 5=played

### Response do sendText:
```json
{
  "key": {
    "remoteJid": "5511999999999@s.whatsapp.net",
    "fromMe": true,
    "id": "XYZ789"
  },
  "message": { "conversation": "Mensagem enviada" },
  "messageTimestamp": 1706547600
}
```

## FLUXO RESUMIDO:

```
ENVIO:
CRM UI → evolution-whatsapp (action: sendShared)
       → POST Evolution API /message/sendText
       → INSERT messages (provider: evolution, source: evolution_shared)

RECEBIMENTO:
WhatsApp → Evolution API → evolution-whatsapp-webhook
         → Busca/cria contato
         → INSERT messages (provider: evolution, source: evolution_shared)
         → Realtime atualiza UI
```
```

---

## DEPOIS DE IMPLEMENTAR:

1. **Testar webhook:** Use https://webhook.site para ver os payloads antes de integrar
2. **Testar envio:** Conectar via QR code e enviar mensagem de teste
3. **Verificar realtime:** Confirmar que mensagens aparecem na UI em tempo real

---

## CHECKLIST:

- [ ] Migração SQL executada
- [ ] Secrets configurados no Supabase
- [ ] Edge function `evolution-whatsapp-webhook` criada
- [ ] Edge function `evolution-whatsapp` criada
- [ ] UI com seletor de provider
- [ ] Hook de envio verificando provider
- [ ] Teste de envio funcionando
- [ ] Teste de recebimento funcionando
