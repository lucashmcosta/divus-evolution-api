# Integração Evolution API + CRM Supabase

Este diretório contém todos os arquivos necessários para integrar o Evolution API com seu CRM no Supabase, permitindo usar **Evolution API** e **WPPConnect** como providers da sessão compartilhada.

## Estrutura

```
integrations/supabase-crm/
├── migrations/
│   └── 001_add_evolution_provider.sql   # Migração do banco
├── edge-functions/
│   ├── evolution-whatsapp-webhook.ts    # Recebe webhooks
│   └── evolution-whatsapp.ts            # Envia mensagens
├── docs/
│   └── EVOLUTION_API_PAYLOADS.md        # Documentação de payloads
└── README.md                            # Este arquivo
```

## Ordem de Implementação

### 1. Deploy do Evolution API (Railway)

1. Faça fork/deploy deste repositório no Railway
2. Configure as variáveis de ambiente (veja `.env.example`)
3. Anote a URL do deploy (ex: `https://seu-evolution.up.railway.app`)

### 2. Migração do Banco (Supabase)

Execute o script `migrations/001_add_evolution_provider.sql` no SQL Editor do Supabase.

### 3. Configurar Secrets no Supabase

```
EVOLUTION_API_URL=https://seu-evolution.up.railway.app
EVOLUTION_API_KEY=sua-api-key-do-evolution
EVOLUTION_INSTANCE_NAME=divus-central
EVOLUTION_WEBHOOK_SECRET=uma-secret-aleatoria
```

### 4. Deploy das Edge Functions

Use o Lovable para criar as edge functions baseadas nos exemplos em `edge-functions/`.

### 5. Configurar UI

Adicione seletor de provider na configuração da sessão compartilhada.

---

## Prompt para o Lovable

Use o prompt abaixo para criar as edge functions e ajustes de UI:
