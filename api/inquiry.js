// Vercel Serverless Function: Telegram Notification Handler
// Also mounted by the Vite dev server (vite.config.js), so dev and prod run the same code.

// 3 MB raw file → ~4 MB base64, safely under Vercel's 4.5 MB request body limit
const MAX_FILE_BASE64_LENGTH = Math.ceil((3 * 1024 * 1024 * 4) / 3) + 1024;
const MAX_COMBINED_BASE64_LENGTH = 4_400_000;

// The 3D visualizer render is a compressed JPEG (see SignStage3D exportPreview)
const MAX_PREVIEW_BASE64_LENGTH = 700_000;
const PREVIEW_DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

// Must stay aligned with SpecInquiry.jsx file input accept list
const ALLOWED_FILE_EXTENSIONS = new Set([
  '.ai', '.dxf', '.pdf', '.eps', '.dwg', '.png', '.jpg', '.jpeg', '.svg', '.zip'
]);

// Telegram sendMessage hard limit is 4096 characters (including markup)
const TELEGRAM_MAX_TEXT = 4096;
const TELEGRAM_FETCH_TIMEOUT_MS = 8000;

// Must cover MEDIUMS in src/i18n/translations.js
const MEDIUM_NAMES = {
  letters: 'მოცულობითი ასოები',
  lightbox: 'ლაითბოქსი',
  billboard: 'ბილბორდი / LED ეკრანი',
  print: 'ბეჭდვა',
  install: 'ნებართვა და მონტაჟი',
  turnkey: 'სრული სარეკლამო პაკეტი'
};

const FIELD_LIMITS = { name: 120, company: 160, email: 160, phone: 40, city: 160, medium: 40, notes: 3000, fileName: 200, previewName: 200 };

// Best-effort flood guard. Serverless instances are short-lived and not shared,
// so this only stops bursts hitting one warm instance — not a substitute for a real limiter.
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const recentByIp = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (recentByIp.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  hits.push(now);
  recentByIp.set(ip, hits);
  if (recentByIp.size > 1000) recentByIp.clear();
  return hits.length > RATE_MAX;
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function getClientIp(req) {
  // Vercel sets x-real-ip and x-vercel-forwarded-for at the edge (not spoofable by the client)
  const trusted = req.headers['x-real-ip'] || req.headers['x-vercel-forwarded-for'];
  if (trusted) return String(trusted).split(',')[0].trim();
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
}

function hasAllowedExtension(fileName) {
  const dot = fileName.lastIndexOf('.');
  if (dot <= 0) return false;
  return ALLOWED_FILE_EXTENSIONS.has(fileName.slice(dot).toLowerCase());
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ success: false, error: 'forbidden_origin' });
  }

  try {
    const data = req.body || {};

    // Honeypot: the "website" field is hidden from people, so only bots fill it.
    // Answer as if delivered so they don't retry with a different strategy.
    if (data.website) {
      return res.status(200).json({ success: true });
    }

    const field = (key) => (typeof data[key] === 'string' ? data[key].trim().slice(0, FIELD_LIMITS[key] || 200) : '');
    const name = field('name');
    const company = field('company');
    const email = field('email');
    const phone = field('phone');
    const city = field('city');
    const medium = field('medium');
    const notes = field('notes');
    const fileName = field('fileName');
    const fileType = typeof data.fileType === 'string' ? data.fileType.slice(0, 100) : '';
    const fileData = typeof data.fileData === 'string' ? data.fileData : null;
    const previewName = field('previewName');
    const previewMatch = typeof data.previewData === 'string' && data.previewData.length <= MAX_PREVIEW_BASE64_LENGTH
      ? PREVIEW_DATA_URL.exec(data.previewData)
      : null;

    if (!name || (!phone && !email)) {
      return res.status(400).json({ success: false, error: 'invalid' });
    }

    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return res.status(429).json({ success: false, error: 'rate_limited' });
    }

    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    // Never report success when the inquiry can't actually be delivered —
    // the client falls back to WhatsApp / phone instead of losing the lead.
    if (!token || !chatId) {
      console.error('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured — inquiry not delivered.');
      return res.status(503).json({
        success: false,
        error: 'not_configured'
      });
    }

    // Validate attachment type and size before forwarding to Telegram
    if (fileData) {
      if (fileName && !hasAllowedExtension(fileName)) {
        return res.status(400).json({
          success: false,
          error: 'invalid_file_type'
        });
      }
      const combinedLength = fileData.length + (previewMatch ? data.previewData.length : 0);
      if (fileData.length > MAX_FILE_BASE64_LENGTH || combinedLength > MAX_COMBINED_BASE64_LENGTH) {
        return res.status(413).json({
          success: false,
          error: 'file_too_large'
        });
      }
    }

    // Digits only for the WhatsApp direct link; require a plausible E.164 length (7-15 digits)
    // so malformed inputs like "+" never cause Telegram to reject the whole inquiry.
    const waDigits = phone.replace(/\D/g, '');
    const receivedAt = new Date().toLocaleString('ka-GE', { timeZone: 'Asia/Tbilisi' });

    // Format Structured HTML Message for Telegram while respecting its 4096-char hard cap
    const buildMessage = (notesText) => `
⚡ <b>ახალი საინჟინრო შეკვეთა — VECTOR HUB</b>
━━━━━━━━━━━━━━━━━━━━━━━━━━
👤 <b>დამკვეთი:</b> ${escapeHtml(name)}
🏢 <b>კომპანია:</b> ${escapeHtml(company || '—')}
📞 <b>ტელეფონი:</b> <code>${escapeHtml(phone || '—')}</code>
✉️ <b>ელ-ფოსტა:</b> ${escapeHtml(email || '—')}
📍 <b>ქალაქი/მისამართი:</b> ${escapeHtml(city || '—')}
━━━━━━━━━━━━━━━━━━━━━━━━━━
📐 <b>პროდუქციის ტიპი:</b> <b>${escapeHtml(MEDIUM_NAMES[medium] || medium || 'ჯერ არ იცის')}</b>
📝 <b>სპეციფიკაცია & შენიშვნები:</b>
<pre>${escapeHtml(notesText || 'დეტალები არ არის მითითებული')}</pre>
${previewMatch ? '🖼 <b>3D ვიზუალიზაცია:</b> მიმაგრებულია ქვემოთ\n' : ''}${fileName ? `📎 <b>მიმაგრებული ფაილი:</b> <code>${escapeHtml(fileName)}</code>\n` : ''}━━━━━━━━━━━━━━━━━━━━━━━━━━
⏰ <b>დრო:</b> ${escapeHtml(receivedAt)}
`;

    let safeNotes = notes;
    let formattedMessage = buildMessage(safeNotes);
    if (formattedMessage.length > TELEGRAM_MAX_TEXT) {
      const overflow = formattedMessage.length - TELEGRAM_MAX_TEXT + 16;
      safeNotes = `${notes.slice(0, Math.max(0, notes.length - overflow))}…`;
      formattedMessage = buildMessage(safeNotes);
    }

    // Inline Keyboard Buttons for One-Click Response (Telegram requires valid http/https URLs)
    const inlineKeyboard = waDigits.length >= 7 && waDigits.length <= 15 ? {
      inline_keyboard: [
        [
          {
            text: '💬 WhatsApp-ში მიწერა',
            url: `https://wa.me/${waDigits}?text=${encodeURIComponent('გამარჯობა ' + name + ', გიკავშირდებით Vector Hub Georgia-დან თქვენს შეკვეთასთან დაკავშირებით.')}`
          }
        ]
      ]
    } : undefined;

    // Send payload to Telegram Bot API
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(TELEGRAM_FETCH_TIMEOUT_MS),
      body: JSON.stringify({
        chat_id: chatId,
        text: formattedMessage,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: inlineKeyboard
      })
    });

    const result = await response.json();

    if (!result.ok) {
      console.error('Telegram API Error:', result);
      return res.status(502).json({
        success: false,
        error: 'dispatch_failed'
      });
    }

    const messageId = result.result?.message_id;

    // The visualizer render goes as a photo (inline preview in the chat), threaded under the inquiry
    let previewSent = false;
    if (previewMatch) {
      try {
        const [, imageType, base64Data] = previewMatch;
        const photoForm = new FormData();
        photoForm.append('chat_id', chatId);
        photoForm.append('photo', new Blob([Buffer.from(base64Data, 'base64')], { type: `image/${imageType}` }), previewName || `visualizer.${imageType === 'jpeg' ? 'jpg' : imageType}`);
        photoForm.append('caption', `🖼 <b>3D ვიზუალიზაცია</b>\n👤 ${escapeHtml(name)}${company ? ` • ${escapeHtml(company)}` : ''}`);
        photoForm.append('parse_mode', 'HTML');
        if (messageId) photoForm.append('reply_parameters', JSON.stringify({ message_id: messageId, allow_sending_without_reply: true }));

        const photoRes = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: 'POST',
          signal: AbortSignal.timeout(TELEGRAM_FETCH_TIMEOUT_MS),
          body: photoForm
        });
        const photoResult = await photoRes.json();
        previewSent = photoResult.ok;
        if (!photoResult.ok) {
          console.warn('Telegram sendPhoto warning:', photoResult);
        }
      } catch (photoErr) {
        console.error('Error forwarding visualizer preview to Telegram:', photoErr);
      }
    }

    // If a physical blueprint file was attached, dispatch it via sendDocument
    let docSent = false;
    if (fileData) {
      try {
        const base64Data = fileData.includes(',') ? fileData.split(',')[1] : fileData;
        const fileBuffer = Buffer.from(base64Data, 'base64');
        const effectiveFileName = fileName || 'blueprint.pdf';
        const blob = new Blob([fileBuffer], { type: fileType || 'application/octet-stream' });

        const docFormData = new FormData();
        docFormData.append('chat_id', chatId);
        docFormData.append('document', blob, effectiveFileName);
        docFormData.append('caption', `📎 <b>${escapeHtml(effectiveFileName)}</b>\n👤 ${escapeHtml(name)}${company ? ` • ${escapeHtml(company)}` : ''}`);
        docFormData.append('parse_mode', 'HTML');
        if (messageId) docFormData.append('reply_parameters', JSON.stringify({ message_id: messageId, allow_sending_without_reply: true }));

        const docRes = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
          method: 'POST',
          signal: AbortSignal.timeout(TELEGRAM_FETCH_TIMEOUT_MS),
          body: docFormData
        });
        const docResult = await docRes.json();
        docSent = docResult.ok;
        if (!docResult.ok) {
          console.warn('Telegram sendDocument warning:', docResult);
        }
      } catch (docErr) {
        console.error('Error forwarding document to Telegram:', docErr);
      }
    }

    return res.status(200).json({
      success: true,
      messageId,
      previewSent,
      docSent
    });
  } catch (error) {
    console.error('Server error processing inquiry:', error);
    return res.status(500).json({
      success: false,
      error: 'server_error'
    });
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
