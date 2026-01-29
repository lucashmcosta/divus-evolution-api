// ==============================================
// EDGE FUNCTION: evolution-whatsapp-webhook
// ==============================================
// Recebe webhooks do Evolution API e salva no CRM
// Config: verify_jwt = false (precisa receber do Railway)

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret',
}

// Converte JID do WhatsApp para E164
function jidToE164(jid: string): string {
  if (!jid) return ''
  const number = jid.split('@')[0]
  return `+${number}`
}

// Extrai texto da mensagem (suporta vários tipos)
function extractMessageBody(message: any): string {
  if (!message) return ''

  if (message.conversation) return message.conversation
  if (message.extendedTextMessage?.text) return message.extendedTextMessage.text
  if (message.imageMessage?.caption) return message.imageMessage.caption
  if (message.videoMessage?.caption) return message.videoMessage.caption
  if (message.documentMessage?.caption) return message.documentMessage.caption

  // Para mídia sem caption
  if (message.imageMessage) return '[Imagem]'
  if (message.videoMessage) return '[Vídeo]'
  if (message.audioMessage) return '[Áudio]'
  if (message.documentMessage) return `[Documento: ${message.documentMessage.fileName || 'arquivo'}]`
  if (message.stickerMessage) return '[Sticker]'
  if (message.contactMessage) return '[Contato]'
  if (message.locationMessage) return '[Localização]'

  return ''
}

// Detecta tipo de mídia
function detectMediaType(message: any): string | null {
  if (!message) return null

  if (message.imageMessage) return 'image'
  if (message.videoMessage) return 'video'
  if (message.audioMessage) return message.audioMessage.ptt ? 'ptt' : 'audio'
  if (message.documentMessage) return 'document'
  if (message.stickerMessage) return 'sticker'

  return null
}

// Mapeia status do Evolution para o CRM
function mapStatus(evolutionStatus: number): string {
  const statusMap: Record<number, string> = {
    1: 'sent',      // PENDING
    2: 'sent',      // SERVER_ACK
    3: 'delivered', // DELIVERY_ACK
    4: 'read',      // READ
    5: 'read',      // PLAYED
  }
  return statusMap[evolutionStatus] || 'sent'
}

serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Validar webhook secret (opcional mas recomendado)
    const webhookSecret = Deno.env.get('EVOLUTION_WEBHOOK_SECRET')
    const receivedSecret = req.headers.get('x-webhook-secret')

    if (webhookSecret && receivedSecret !== webhookSecret) {
      console.error('Invalid webhook secret')
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const payload = await req.json()
    console.log('Evolution webhook received:', JSON.stringify(payload, null, 2))

    const { event, instance, data } = payload

    // Criar cliente Supabase com service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Buscar sessão compartilhada pelo nome da instância
    const { data: session, error: sessionError } = await supabase
      .from('shared_whatsapp_session')
      .select('*')
      .eq('session_name', instance)
      .eq('provider', 'evolution')
      .single()

    if (sessionError || !session) {
      console.log('Session not found for instance:', instance)
      // Não retorna erro - pode ser uma instância não configurada
      return new Response(JSON.stringify({ status: 'ignored', reason: 'session_not_found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Processar eventos
    switch (event) {
      case 'MESSAGES_UPSERT': {
        await handleMessageUpsert(supabase, session, data)
        break
      }

      case 'MESSAGES_UPDATE': {
        await handleMessageUpdate(supabase, data)
        break
      }

      case 'CONNECTION_UPDATE': {
        await handleConnectionUpdate(supabase, session, data)
        break
      }

      case 'SEND_MESSAGE': {
        // Confirmação de envio - pode ser ignorado se já salvamos no envio
        console.log('Send message confirmation:', data.key?.id)
        break
      }

      default:
        console.log('Unhandled event:', event)
    }

    return new Response(JSON.stringify({ status: 'ok' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Webhook error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

// ==============================================
// HANDLERS
// ==============================================

async function handleMessageUpsert(supabase: any, session: any, data: any) {
  const { key, message, pushName, messageTimestamp } = data

  if (!key || !message) {
    console.log('Invalid message data')
    return
  }

  const { remoteJid, fromMe, id: messageId } = key

  // Ignorar mensagens de grupo por enquanto
  if (remoteJid.includes('@g.us')) {
    console.log('Ignoring group message')
    return
  }

  // Verificar duplicata
  const { data: existing } = await supabase
    .from('messages')
    .select('id')
    .eq('source_reference_id', messageId)
    .single()

  if (existing) {
    console.log('Message already exists:', messageId)
    return
  }

  // Extrair dados
  const contactPhone = jidToE164(remoteJid)
  const sessionPhone = session.phone_number
  const body = extractMessageBody(message)
  const mediaType = detectMediaType(message)
  const direction = fromMe ? 'outbound' : 'inbound'
  const timestamp = new Date(messageTimestamp * 1000).toISOString()

  // Buscar contato
  let contact = await findContactByPhone(supabase, contactPhone)

  // Criar contato se não existir (apenas para inbound)
  if (!contact && !fromMe) {
    contact = await createContactAndDeal(supabase, contactPhone, pushName)
  }

  if (!contact) {
    console.log('Could not find or create contact for:', contactPhone)
    return
  }

  // Montar registro da mensagem
  const messageRecord: any = {
    provider: 'evolution',
    channel: 'whatsapp',
    direction,
    from_e164: fromMe ? sessionPhone : contactPhone,
    to_e164: fromMe ? contactPhone : sessionPhone,
    body,
    status: fromMe ? 'sent' : 'received',
    contact_id: contact.id,
    lead_id: contact.lead_id || null,
    source: fromMe ? 'whatsapp_app' : 'evolution_shared',
    source_reference_id: messageId,
    source_phone: sessionPhone,
    sent_at: fromMe ? timestamp : null,
    received_at: fromMe ? null : timestamp,
    sent_by_app_user_id: null, // Mensagem não enviada pelo CRM
  }

  // Adicionar dados de mídia se houver
  if (mediaType) {
    messageRecord.media_type = mediaType
    // TODO: Download e upload da mídia para o Storage
    // messageRecord.media_url = ...
    // messageRecord.media_storage_path = ...
  }

  // Inserir mensagem
  const { error: insertError } = await supabase
    .from('messages')
    .insert(messageRecord)

  if (insertError) {
    console.error('Error inserting message:', insertError)
  } else {
    console.log('Message saved:', messageId, direction)
  }
}

async function handleMessageUpdate(supabase: any, data: any) {
  const { key, update } = data

  if (!key || !update) return

  const { id: messageId } = key
  const newStatus = mapStatus(update.status)

  const { error } = await supabase
    .from('messages')
    .update({ status: newStatus })
    .eq('source_reference_id', messageId)

  if (error) {
    console.error('Error updating message status:', error)
  } else {
    console.log('Message status updated:', messageId, newStatus)
  }
}

async function handleConnectionUpdate(supabase: any, session: any, data: any) {
  const { state } = data

  // Mapear estado
  const statusMap: Record<string, string> = {
    'open': 'connected',
    'connecting': 'connecting',
    'close': 'disconnected',
  }

  const newStatus = statusMap[state] || 'disconnected'

  const updates: any = {
    status: newStatus,
    updated_at: new Date().toISOString(),
  }

  if (state === 'open') {
    updates.last_connected_at = new Date().toISOString()
  }

  const { error } = await supabase
    .from('shared_whatsapp_session')
    .update(updates)
    .eq('id', session.id)

  if (error) {
    console.error('Error updating session status:', error)
  } else {
    console.log('Session status updated:', newStatus)
  }
}

// ==============================================
// HELPERS
// ==============================================

async function findContactByPhone(supabase: any, phone: string) {
  // Remover + do início para buscar
  const phoneClean = phone.replace(/^\+/, '')

  // Primeiro buscar em contact_phones
  const { data: contactPhone } = await supabase
    .from('contact_phones')
    .select('contact_id')
    .or(`number_e164.eq.${phone},number_e164.eq.+${phoneClean}`)
    .limit(1)
    .single()

  if (contactPhone) {
    const { data: contact } = await supabase
      .from('contacts')
      .select('*, deals(id)')
      .eq('id', contactPhone.contact_id)
      .single()

    return contact ? { ...contact, lead_id: contact.deals?.[0]?.id } : null
  }

  // Fallback: buscar em contacts.primary_phone
  const { data: contact } = await supabase
    .from('contacts')
    .select('*, deals(id)')
    .or(`primary_phone.eq.${phone},primary_phone.eq.${phoneClean}`)
    .limit(1)
    .single()

  return contact ? { ...contact, lead_id: contact.deals?.[0]?.id } : null
}

async function createContactAndDeal(supabase: any, phone: string, pushName?: string) {
  const phoneClean = phone.replace(/^\+/, '')

  // Extrair nome do pushName ou usar número
  const firstName = pushName || phoneClean

  // Criar contato
  const { data: contact, error: contactError } = await supabase
    .from('contacts')
    .insert({
      first_name: firstName,
      primary_phone: phone,
      primary_phone_country_code: phone.substring(0, 3), // Ex: +55
      contacts_source: 'Inbound',
      contacts_channel: 'WhatsApp',
      contact_lifecycle_status: 'lead',
    })
    .select()
    .single()

  if (contactError || !contact) {
    console.error('Error creating contact:', contactError)
    return null
  }

  // Criar entrada em contact_phones
  await supabase
    .from('contact_phones')
    .insert({
      contact_id: contact.id,
      number_e164: phone,
      label: 'mobile',
      is_primary: true,
    })

  // Criar deal
  const { data: deal, error: dealError } = await supabase
    .from('deals')
    .insert({
      contact_id: contact.id,
      stage: 'lead',
      deals_source: 'Inbound',
      deals_channel: 'WhatsApp',
    })
    .select()
    .single()

  if (dealError) {
    console.error('Error creating deal:', dealError)
  }

  console.log('Created contact and deal for:', phone)

  return { ...contact, lead_id: deal?.id }
}
