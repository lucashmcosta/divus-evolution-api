/**
 * DIVUS EVOLUTION API - Adapter de Compatibilidade
 * 
 * Este arquivo mostra como migrar as chamadas do WPPConnect para Evolution API
 * Use como referência para atualizar seu frontend (Lovable/React)
 */

// ============================================
// CONFIGURAÇÃO
// ============================================

const EVOLUTION_URL = 'https://sua-evolution.up.railway.app';
const API_KEY = 'sua-chave-api';

const headers = {
  'Content-Type': 'application/json',
  'apikey': API_KEY
};

// ============================================
// FUNÇÕES ADAPTADAS
// ============================================

/**
 * Criar/Iniciar uma instância (equivalente a start-session)
 */
async function startSession(sessionName, webhookUrl) {
  const response = await fetch(`${EVOLUTION_URL}/instance/create`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      instanceName: sessionName,
      qrcode: true,
      integration: 'WHATSAPP-BAILEYS',
      webhook: {
        url: webhookUrl,
        byEvents: false,
        base64: true, // Receber mídia em base64
        events: [
          'MESSAGES_UPSERT',
          'MESSAGES_UPDATE', 
          'SEND_MESSAGE',
          'CONNECTION_UPDATE',
          'CALL'
        ]
      }
    })
  });
  
  const data = await response.json();
  
  // Adaptar resposta para formato esperado pelo frontend
  return {
    success: response.ok,
    session: sessionName,
    qrCode: data.qrcode?.base64 || null,
    status: data.state || 'initializing',
    // Evolution retorna QR já no create se qrcode: true
  };
}

/**
 * Obter QR Code (equivalente a /qrcode)
 */
async function getQRCode(sessionName) {
  const response = await fetch(`${EVOLUTION_URL}/instance/connect/${sessionName}`, {
    method: 'GET',
    headers
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    qrCode: data.base64 || null,
    connected: data.state === 'open',
    status: data.state === 'open' ? 'connected' : 'qrcode'
  };
}

/**
 * Verificar status da conexão (equivalente a /status)
 */
async function getStatus(sessionName) {
  const response = await fetch(`${EVOLUTION_URL}/instance/connectionState/${sessionName}`, {
    method: 'GET',
    headers
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    status: data.state === 'open' ? 'connected' : 'disconnected',
    connected: data.state === 'open',
    state: data.state
  };
}

/**
 * Enviar mensagem de texto (equivalente a /sendText)
 */
async function sendText(sessionName, phone, message) {
  // Limpar número (Evolution aceita com ou sem @s.whatsapp.net)
  const cleanPhone = phone.replace('@c.us', '').replace('@s.whatsapp.net', '').replace(/\D/g, '');
  
  const response = await fetch(`${EVOLUTION_URL}/message/sendText/${sessionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      number: cleanPhone,
      text: message
    })
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    to: cleanPhone,
    result: data,
    message: response.ok ? 'Sent successfully' : data.message
  };
}

/**
 * Enviar imagem (equivalente a /send-image)
 */
async function sendImage(sessionName, phone, base64, caption = '', filename = 'image.png') {
  const cleanPhone = phone.replace('@c.us', '').replace('@s.whatsapp.net', '').replace(/\D/g, '');
  
  const response = await fetch(`${EVOLUTION_URL}/message/sendMedia/${sessionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      number: cleanPhone,
      mediatype: 'image',
      media: base64,
      caption: caption,
      fileName: filename
    })
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    to: cleanPhone,
    result: data
  };
}

/**
 * Enviar documento/arquivo (equivalente a /send-file)
 */
async function sendFile(sessionName, phone, base64, filename, caption = '') {
  const cleanPhone = phone.replace('@c.us', '').replace('@s.whatsapp.net', '').replace(/\D/g, '');
  
  const response = await fetch(`${EVOLUTION_URL}/message/sendMedia/${sessionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      number: cleanPhone,
      mediatype: 'document',
      media: base64,
      caption: caption,
      fileName: filename
    })
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    to: cleanPhone,
    result: data
  };
}

/**
 * Enviar áudio/voz (equivalente a /send-voice)
 */
async function sendVoice(sessionName, phone, base64Audio) {
  const cleanPhone = phone.replace('@c.us', '').replace('@s.whatsapp.net', '').replace(/\D/g, '');
  
  const response = await fetch(`${EVOLUTION_URL}/message/sendWhatsAppAudio/${sessionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      number: cleanPhone,
      audio: base64Audio
    })
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    to: cleanPhone,
    result: data
  };
}

/**
 * Enviar localização (equivalente a /send-location)
 */
async function sendLocation(sessionName, phone, latitude, longitude, description = '') {
  const cleanPhone = phone.replace('@c.us', '').replace('@s.whatsapp.net', '').replace(/\D/g, '');
  
  const response = await fetch(`${EVOLUTION_URL}/message/sendLocation/${sessionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      number: cleanPhone,
      name: description,
      address: description,
      latitude: latitude,
      longitude: longitude
    })
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    to: cleanPhone,
    result: data
  };
}

/**
 * Enviar contato/vCard (equivalente a /send-contact)
 */
async function sendContact(sessionName, phone, contactName, contactPhone) {
  const cleanPhone = phone.replace('@c.us', '').replace('@s.whatsapp.net', '').replace(/\D/g, '');
  const cleanContactPhone = contactPhone.replace(/\D/g, '');
  
  const response = await fetch(`${EVOLUTION_URL}/message/sendContact/${sessionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      number: cleanPhone,
      contact: [{
        fullName: contactName,
        wuid: cleanContactPhone,
        phoneNumber: cleanContactPhone
      }]
    })
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    to: cleanPhone,
    result: data
  };
}

/**
 * Logout/Desconectar (equivalente a /logout)
 */
async function logout(sessionName) {
  const response = await fetch(`${EVOLUTION_URL}/instance/logout/${sessionName}`, {
    method: 'DELETE',
    headers
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    message: response.ok ? 'Logged out successfully' : data.message
  };
}

/**
 * Deletar instância completamente (equivalente a /reset)
 */
async function deleteInstance(sessionName) {
  const response = await fetch(`${EVOLUTION_URL}/instance/delete/${sessionName}`, {
    method: 'DELETE',
    headers
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    message: response.ok ? 'Instance deleted successfully' : data.message
  };
}

/**
 * Listar todas as instâncias (equivalente a /sessions)
 */
async function listSessions() {
  const response = await fetch(`${EVOLUTION_URL}/instance/fetchInstances`, {
    method: 'GET',
    headers
  });
  
  const data = await response.json();
  
  // Adaptar para formato esperado
  const sessions = (data || []).map(instance => ({
    name: instance.instanceName,
    status: instance.connectionStatus === 'open' ? 'connected' : 'disconnected',
    connected: instance.connectionStatus === 'open'
  }));
  
  return {
    success: response.ok,
    count: sessions.length,
    sessions
  };
}

/**
 * Configurar webhook para uma instância (equivalente a POST /webhook)
 */
async function setWebhook(sessionName, webhookUrl) {
  const response = await fetch(`${EVOLUTION_URL}/webhook/set/${sessionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      url: webhookUrl,
      byEvents: false,
      base64: true,
      events: [
        'MESSAGES_UPSERT',
        'MESSAGES_UPDATE',
        'SEND_MESSAGE', 
        'CONNECTION_UPDATE',
        'CALL'
      ]
    })
  });
  
  const data = await response.json();
  
  return {
    success: response.ok,
    session: sessionName,
    webhook: webhookUrl
  };
}

// ============================================
// PROCESSAMENTO DE WEBHOOK (para seu backend)
// ============================================

/**
 * Converter webhook da Evolution para formato do WPPConnect
 * Use isso no seu backend que recebe os webhooks
 */
function convertEvolutionWebhook(evolutionPayload) {
  const { event, instance, data } = evolutionPayload;
  
  switch (event) {
    case 'messages.upsert':
      return {
        type: 'message',
        event: 'onAnyMessage',
        session: instance,
        message: {
          id: data.key?.id,
          from: data.key?.remoteJid,
          to: data.key?.fromMe ? data.key?.remoteJid : null,
          body: data.message?.conversation || 
                data.message?.extendedTextMessage?.text ||
                data.message?.imageMessage?.caption ||
                data.message?.documentMessage?.caption ||
                '',
          type: getMessageType(data.message),
          timestamp: data.messageTimestamp,
          fromMe: data.key?.fromMe || false,
          isGroupMsg: data.key?.remoteJid?.includes('@g.us') || false,
          notifyName: data.pushName,
          // Mídia (se houver)
          mimetype: data.message?.imageMessage?.mimetype ||
                    data.message?.documentMessage?.mimetype ||
                    data.message?.audioMessage?.mimetype,
          mediaData: data.message?.base64 ? {
            base64: data.message.base64,
            mimetype: data.message?.imageMessage?.mimetype ||
                      data.message?.documentMessage?.mimetype
          } : null
        },
        timestamp: Date.now()
      };
      
    case 'connection.update':
      return {
        type: 'state',
        event: 'onStateChange',
        session: instance,
        state: data.state === 'open' ? 'CONNECTED' : 'DISCONNECTED',
        timestamp: Date.now()
      };
      
    case 'call':
      return {
        type: 'call',
        event: 'onIncomingCall',
        session: instance,
        call: {
          id: data.id,
          peerJid: data.from,
          isVideo: data.isVideo || false
        },
        timestamp: Date.now()
      };
      
    default:
      return evolutionPayload;
  }
}

function getMessageType(message) {
  if (!message) return 'unknown';
  if (message.conversation) return 'chat';
  if (message.extendedTextMessage) return 'chat';
  if (message.imageMessage) return 'image';
  if (message.videoMessage) return 'video';
  if (message.audioMessage) return 'audio';
  if (message.documentMessage) return 'document';
  if (message.stickerMessage) return 'sticker';
  if (message.contactMessage) return 'vcard';
  if (message.locationMessage) return 'location';
  return 'unknown';
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  // Funções principais
  startSession,
  getQRCode,
  getStatus,
  sendText,
  sendImage,
  sendFile,
  sendVoice,
  sendLocation,
  sendContact,
  logout,
  deleteInstance,
  listSessions,
  setWebhook,
  
  // Utilitários
  convertEvolutionWebhook
};
