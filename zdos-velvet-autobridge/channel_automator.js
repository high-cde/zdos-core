const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, 'config.json');
const QUEUE_PATH = path.join(__dirname, 'queue.json');
const KB_PATH = path.join(__dirname, 'knowledge_our_velvet.json');
const SOCIAL_OUTBOX_PATH = path.join(__dirname, 'outbox_social.txt');

const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
const kb = fs.existsSync(KB_PATH) ? JSON.parse(fs.readFileSync(KB_PATH, 'utf8')) : {};
const CHANNEL_ID = cfg.channelChatId || '-1003358354616';
const GROUP_ID = cfg.groupChatId || '-1004334700294';
const POLL_MS = Number(cfg.pollIntervalMs || 30000);

function defaultButtons(item) {
  if (item.buttons === false) return undefined;
  if (Array.isArray(item.buttons) && item.buttons.length > 0) {
    return { inline_keyboard: item.buttons };
  }
  return {
    inline_keyboard: [
      [
        { text: '🗝️ Crea Account & ID $OV', url: cfg.gateUrl || 'https://velvet.x-zdos.it/invite-gate.html' },
        { text: '📡 Meat Radar 30km', url: 'https://velvet.x-zdos.it/dashboard.html' }
      ],
      [
        { text: '🛒 Shop 18+', url: cfg.shopUrl || 'https://velvet.x-zdos.it/shop.html' },
        { text: '⚡ xZDOS ($DSN)', url: cfg.xzdosSwapUrl || 'https://swap.x-zdos.it/?ref=6C61wDacAtx3QHQYVw17fnm5GEaEAnc1XienNJKn2bsD' }
      ]
    ]
  };
}

function appendSocialBundle(item) {
  const gate = kb.gateways?.inviteGate || cfg.gateUrl || 'https://velvet.x-zdos.it/invite-gate.html';
  const radar = kb.gateways?.dashboardRadar || 'https://velvet.x-zdos.it/dashboard.html';
  const wa = kb.socials?.whatsappChannel || 'https://whatsapp.com/channel/0029Vb9Rbee89inrYLhdem1n';
  const dc = kb.socials?.discord || 'https://discord.gg/BcMh6vcpQX';
  const body = item.text || (item.poll ? `📊 SONDAGGIO OUR VELVET: ${item.poll.question}` : '');

  const block = [
    `=== [${new Date().toISOString()}] ID: ${item.id} ===`,
    '[X / TWITTER]',
    `🖤 ${body.slice(0, 220)}…`,
    `Gate 18+: ${gate} · Radar: ${radar} #OurVelvet #VelvetCity`,
    '',
    '[WHATSAPP / DISCORD]',
    body,
    `Canale WA: ${wa} | Discord: ${dc}`,
    '========================================',
    ''
  ].join('\n');

  fs.appendFileSync(SOCIAL_OUTBOX_PATH, block, 'utf8');
}

async function tgApi(method, payload) {
  if (!cfg.botToken) {
    console.log(`[DRY-RUN ${method}]`, JSON.stringify(payload));
    return { ok: true, result: { message_id: Date.now() } };
  }
  const res = await fetch(`https://api.telegram.org/bot${cfg.botToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Telegram ${method} error: ${JSON.stringify(data)}`);
  }
  return data;
}

function resolveTargets(item) {
  const t = item.targets || ['channel'];
  const out = [];
  if (t.includes('channel')) out.push({ label: 'channel', id: CHANNEL_ID });
  if (t.includes('group') && GROUP_ID) out.push({ label: 'group', id: GROUP_ID });
  if (Array.isArray(item.extraChatIds)) {
    for (const cid of item.extraChatIds) out.push({ label: 'extra', id: cid });
  }
  return out;
}

async function processQueue() {
  if (!fs.existsSync(QUEUE_PATH)) return;
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
  let changed = false;

  for (const item of queue) {
    if (item.editMessageId && item.text && !item.edited) {
      const targetChat = item.editChatId || CHANNEL_ID;
      await tgApi('editMessageText', {
        chat_id: targetChat,
        message_id: item.editMessageId,
        text: item.text,
        reply_markup: defaultButtons(item),
        disable_web_page_preview: Boolean(item.disablePreview)
      });
      item.edited = true;
      item.editedAt = new Date().toISOString();
      changed = true;
      console.log(`[EDITED] ${item.id} msg#${item.editMessageId} -> ${targetChat}`);
      continue;
    }

    if (!item.sent && (item.text || item.poll)) {
      item.sentTargets = item.sentTargets || {};
      const targets = resolveTargets(item);

      for (const target of targets) {
        if (item.sentTargets[target.id]) continue;
        let resp;
        if (item.poll && item.poll.question && Array.isArray(item.poll.options) && item.poll.options.length >= 2) {
          resp = await tgApi('sendPoll', {
            chat_id: target.id,
            question: item.poll.question,
            options: item.poll.options,
            is_anonymous: item.poll.isAnonymous !== undefined ? Boolean(item.poll.isAnonymous) : true,
            allows_multiple_answers: Boolean(item.poll.multipleChoice)
          });
        } else {
          resp = await tgApi('sendMessage', {
            chat_id: target.id,
            text: item.text,
            reply_markup: defaultButtons(item),
            disable_web_page_preview: Boolean(item.disablePreview)
          });
        }
        item.sentTargets[target.id] = {
          messageId: resp.result?.message_id || null,
          sentAt: new Date().toISOString()
        };
        changed = true;
        console.log(`[SENT] ${item.id} (${target.label}) -> ${target.id} msg#${resp.result?.message_id}`);
      }

      if (targets.every(t => Boolean(item.sentTargets[t.id]))) {
        item.sent = true;
        item.sentAt = new Date().toISOString();
        appendSocialBundle(item);
        changed = true;
      }
    }
  }

  if (changed) {
    fs.writeFileSync(QUEUE_PATH, JSON.stringify(queue, null, 2));
  }
}

console.log(`[ZDOS-AUTOBRIDGE OMNIBUS] Attivo | Canale: ${CHANNEL_ID} | Gruppo: ${GROUP_ID}`);
processQueue().catch(err => console.error('[QUEUE ERROR]', err.message));
setInterval(() => {
  processQueue().catch(err => console.error('[QUEUE ERROR]', err.message));
}, POLL_MS);
