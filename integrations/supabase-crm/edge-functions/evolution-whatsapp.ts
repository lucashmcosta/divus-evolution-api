// ==============================================
// EDGE FUNCTION: evolution-whatsapp
// ==============================================
// Gerencia envio de mensagens e conexão via Evolution API
// Config: verify_jwt = true

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Variáveis de ambiente
const EVOLUTION_API_URL = Deno.env.get('EVOLUTION_API_URL')!
const EVOLUTION_API_KEY = Deno.env.get('EVOLUTION_API_KEY')!
const EVOLUTION_INSTANCE_NAME = Deno.env.get('EVOLUTION_INSTANCE_NAME') || 'divus-central'

serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { action, ...params } = await req.json()

    // Autenticação
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Criar cliente Supabase
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Verificar usuário autenticado
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabase.auth.getUser(token)

    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Roteamento de ações
    let result: any

    switch (action) {
      case 'sendShared':
        result = await sendSharedMessage(supabase, user.id, params)
        break

      case 'sendMediaShared':
        result = await sendSharedMedia(supabase, user.id, params)
        break

      case 'checkSharedStatus':
        result = await checkSharedStatus()
        break

      case 'startSharedSession':
        result = await startSharedSession(supabase, user.id, params)
        break

      case 'disconnectShared':
        result = await disconnectShared(supabase)
        break

      case 'getQrCode':
        result = await getQrCode()
        break

      default:
        return new Response(JSON.stringify({ error: 'Invalid action' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Evolution function error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

// ==============================================
// ACTIONS
// ==============================================

async function sendSharedMessage(supabase: any, userId: string, params: any) {
  const { to, body, contactId, leadId } = params

  if (!to || !body) {
    throw new Error('Missing required fields: to, body')
  }

  // Formatar número (remover + e caracteres especiais)
  const number = to.replace(/\D/g, '')

  // Enviar via Evolution API
  const response = await fetch(`${EVOLUTION_API_URL}/message/sendText/${EVOLUTION_INSTANCE_NAME}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': EVOLUTION_API_KEY,
    },
    body: JSON.stringify({
      number,
      text: body,
    }),
  })

  if (!response.ok) {
    const errorData = await response.text()
    console.error('Evolution API error:', errorData)
    throw new Error(`Failed to send message: ${response.status}`)
  }

  const evolutionResponse = await response.json()
  console.log('Evolution send response:', evolutionResponse)

  // Buscar dados da sessão para obter número de origem
  const { data: session } = await supabase
    .from('shared_whatsapp_session')
    .select('phone_number')
    .eq('provider', 'evolution')
    .eq('session_name', EVOLUTION_INSTANCE_NAME)
    .single()

  const sourcePhone = session?.phone_number || ''

  // Salvar mensagem no banco
  const messageRecord = {
    provider: 'evolution',
    channel: 'whatsapp',
    direction: 'outbound',
    from_e164: sourcePhone,
    to_e164: to.startsWith('+') ? to : `+${number}`,
    body,
    status: 'sent',
    contact_id: contactId || null,
    lead_id: leadId || null,
    source: 'evolution_shared',
    source_reference_id: evolutionResponse.key?.id || null,
    source_phone: sourcePhone,
    sent_at: new Date().toISOString(),
    sent_by_app_user_id: userId,
  }

  const { data: message, error: insertError } = await supabase
    .from('messages')
    .insert(messageRecord)
    .select()
    .single()

  if (insertError) {
    console.error('Error saving message:', insertError)
  }

  return {
    success: true,
    messageId: evolutionResponse.key?.id,
    message,
  }
}

async function sendSharedMedia(supabase: any, userId: string, params: any) {
  const { to, mediaBase64, mediaType, caption, contactId, leadId } = params

  if (!to || !mediaBase64 || !mediaType) {
    throw new Error('Missing required fields: to, mediaBase64, mediaType')
  }

  const number = to.replace(/\D/g, '')

  // Determinar mimetype
  const mimetypeMap: Record<string, string> = {
    'image': 'image/jpeg',
    'video': 'video/mp4',
    'audio': 'audio/ogg',
    'document': 'application/octet-stream',
  }

  // Enviar via Evolution API
  const response = await fetch(`${EVOLUTION_API_URL}/message/sendMedia/${EVOLUTION_INSTANCE_NAME}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': EVOLUTION_API_KEY,
    },
    body: JSON.stringify({
      number,
      mediatype: mediaType,
      mimetype: mimetypeMap[mediaType] || 'application/octet-stream',
      caption: caption || '',
      media: mediaBase64,
    }),
  })

  if (!response.ok) {
    const errorData = await response.text()
    console.error('Evolution API error:', errorData)
    throw new Error(`Failed to send media: ${response.status}`)
  }

  const evolutionResponse = await response.json()
  console.log('Evolution media send response:', evolutionResponse)

  // Buscar dados da sessão
  const { data: session } = await supabase
    .from('shared_whatsapp_session')
    .select('phone_number')
    .eq('provider', 'evolution')
    .eq('session_name', EVOLUTION_INSTANCE_NAME)
    .single()

  const sourcePhone = session?.phone_number || ''

  // Salvar mensagem
  const messageRecord = {
    provider: 'evolution',
    channel: 'whatsapp',
    direction: 'outbound',
    from_e164: sourcePhone,
    to_e164: to.startsWith('+') ? to : `+${number}`,
    body: caption || `[${mediaType}]`,
    status: 'sent',
    contact_id: contactId || null,
    lead_id: leadId || null,
    source: 'evolution_shared',
    source_reference_id: evolutionResponse.key?.id || null,
    source_phone: sourcePhone,
    sent_at: new Date().toISOString(),
    sent_by_app_user_id: userId,
    media_type: mediaType,
  }

  const { data: message, error: insertError } = await supabase
    .from('messages')
    .insert(messageRecord)
    .select()
    .single()

  if (insertError) {
    console.error('Error saving message:', insertError)
  }

  return {
    success: true,
    messageId: evolutionResponse.key?.id,
    message,
  }
}

async function checkSharedStatus() {
  const response = await fetch(
    `${EVOLUTION_API_URL}/instance/connectionState/${EVOLUTION_INSTANCE_NAME}`,
    {
      method: 'GET',
      headers: {
        'apikey': EVOLUTION_API_KEY,
      },
    }
  )

  if (!response.ok) {
    // Instância pode não existir ainda
    if (response.status === 404) {
      return { state: 'not_created', connected: false }
    }
    throw new Error(`Failed to check status: ${response.status}`)
  }

  const data = await response.json()
  const state = data.instance?.state || 'close'

  return {
    state,
    connected: state === 'open',
    instanceName: EVOLUTION_INSTANCE_NAME,
  }
}

async function startSharedSession(supabase: any, userId: string, params: any) {
  const { webhookUrl } = params

  // Primeiro verificar se instância já existe
  const statusResponse = await fetch(
    `${EVOLUTION_API_URL}/instance/connectionState/${EVOLUTION_INSTANCE_NAME}`,
    {
      method: 'GET',
      headers: { 'apikey': EVOLUTION_API_KEY },
    }
  )

  if (statusResponse.ok) {
    // Instância existe, apenas pegar QR code
    return await getQrCode()
  }

  // Criar nova instância
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const defaultWebhookUrl = webhookUrl || `${supabaseUrl}/functions/v1/evolution-whatsapp-webhook`
  const webhookSecret = Deno.env.get('EVOLUTION_WEBHOOK_SECRET') || ''

  const createResponse = await fetch(`${EVOLUTION_API_URL}/instance/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': EVOLUTION_API_KEY,
    },
    body: JSON.stringify({
      instanceName: EVOLUTION_INSTANCE_NAME,
      integration: 'WHATSAPP_BAILEYS',
      qrcode: true,
      webhook: {
        enabled: true,
        url: defaultWebhookUrl,
        events: [
          'MESSAGES_UPSERT',
          'MESSAGES_UPDATE',
          'CONNECTION_UPDATE',
          'SEND_MESSAGE',
        ],
        headers: webhookSecret ? { 'x-webhook-secret': webhookSecret } : {},
      },
    }),
  })

  if (!createResponse.ok) {
    const errorData = await createResponse.text()
    console.error('Failed to create instance:', errorData)
    throw new Error(`Failed to create instance: ${createResponse.status}`)
  }

  const createData = await createResponse.json()

  // Atualizar ou criar registro da sessão compartilhada
  const { error: upsertError } = await supabase
    .from('shared_whatsapp_session')
    .upsert({
      session_name: EVOLUTION_INSTANCE_NAME,
      provider: 'evolution',
      status: 'connecting',
      is_active: true,
      connected_by: userId,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'session_name',
    })

  if (upsertError) {
    console.error('Error upserting session:', upsertError)
  }

  return {
    success: true,
    qrcode: createData.qrcode,
    instanceName: EVOLUTION_INSTANCE_NAME,
  }
}

async function disconnectShared(supabase: any) {
  const response = await fetch(
    `${EVOLUTION_API_URL}/instance/logout/${EVOLUTION_INSTANCE_NAME}`,
    {
      method: 'DELETE',
      headers: {
        'apikey': EVOLUTION_API_KEY,
      },
    }
  )

  // Atualizar status no banco
  await supabase
    .from('shared_whatsapp_session')
    .update({
      status: 'disconnected',
      updated_at: new Date().toISOString(),
    })
    .eq('session_name', EVOLUTION_INSTANCE_NAME)
    .eq('provider', 'evolution')

  if (!response.ok) {
    const errorData = await response.text()
    console.error('Disconnect error:', errorData)
    // Não lançar erro - pode ser que já esteja desconectado
  }

  return { success: true, disconnected: true }
}

async function getQrCode() {
  const response = await fetch(
    `${EVOLUTION_API_URL}/instance/connect/${EVOLUTION_INSTANCE_NAME}`,
    {
      method: 'GET',
      headers: {
        'apikey': EVOLUTION_API_KEY,
      },
    }
  )

  if (!response.ok) {
    if (response.status === 404) {
      return { error: 'Instance not found', needsCreate: true }
    }
    throw new Error(`Failed to get QR code: ${response.status}`)
  }

  const data = await response.json()

  return {
    qrcode: {
      code: data.code,
      base64: data.base64,
    },
    instanceName: EVOLUTION_INSTANCE_NAME,
  }
}
