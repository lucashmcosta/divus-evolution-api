-- ============================================
-- MIGRAÇÃO: Adicionar suporte a Evolution API
-- ============================================
-- Execute este script no Supabase SQL Editor

-- 1. Adicionar coluna provider na sessão compartilhada
ALTER TABLE shared_whatsapp_session
ADD COLUMN IF NOT EXISTS provider text DEFAULT 'wppconnect';

COMMENT ON COLUMN shared_whatsapp_session.provider IS 'Provider do WhatsApp: wppconnect | evolution';

-- 2. Adicionar servidor Evolution na tabela wpp_services
-- (Ajuste a URL e token após deploy no Railway)
INSERT INTO wpp_services (
  id,
  nome,
  url,
  api_token,
  is_shared,
  status,
  max_sessions,
  current_sessions,
  created_at,
  updated_at
)
VALUES (
  gen_random_uuid(),
  'evolution-shared',
  'https://SEU-EVOLUTION-API.up.railway.app',  -- AJUSTAR!
  'SUA-API-KEY-AQUI',  -- AJUSTAR!
  true,
  'active',
  10,
  0,
  now(),
  now()
)
ON CONFLICT DO NOTHING;

-- 3. Criar índice para busca por provider (performance)
CREATE INDEX IF NOT EXISTS idx_shared_whatsapp_session_provider
ON shared_whatsapp_session(provider);

-- 4. Criar índice para busca por provider nas mensagens
CREATE INDEX IF NOT EXISTS idx_messages_provider
ON messages(provider);

-- 5. Atualizar RLS se necessário (ajuste conforme sua política)
-- A tabela messages já deve ter RLS configurado, mas verifique se
-- as políticas permitem inserção com provider = 'evolution'
