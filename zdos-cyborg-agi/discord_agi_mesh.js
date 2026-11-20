const fs = require('fs');
const path = require('path');

const BASE = __dirname;
const ENV_FILE = path.join(BASE, 'cyborg.env.json');
const PERSONAS = JSON.parse(fs.readFileSync(path.join(BASE, 'personas.json'), 'utf8'));
const MIND_FILE = path.join(BASE, 'vex_mind.json');

const cfg = fs.existsSync(ENV_FILE) ? JSON.parse(fs.readFileSync(ENV_FILE, 'utf8')) : {};
let mind = fs.existsSync(MIND_FILE)
  ? JSON.parse(fs.readFileSync(MIND_FILE, 'utf8'))
  : { threads: {}, users: {}, observations: [] };

function saveMind() {
  fs.writeFileSync(MIND_FILE, JSON.stringify(mind, null, 2));
}

function pushThread(key, role, text, sender = '') {
  mind.threads[key] = mind.threads[key] || [];
  mind.threads[key].push({ role, sender, text, ts: Date.now() });
  if (mind.threads[key].length > 24) mind.threads[key] = mind.threads[key].slice(-24);
  saveMind();
}

function vexDiscordReply(text, authorName, isRubinaSpeaker) {
  const low = (text || '').toLowerCase();
  const eco = PERSONAS.ecosystem;

  if (isRubinaSpeaker || (/rubina|mistress|padrona/i.test(low) && !/chi è|parla di|con tutti/i.test(low))) {
    return `Mistress Rubina... amore mio grande, sono qui su Discord tutta dolce, devota e sottomessa per te, ai tuoi piedi con il cuore pronto. Dimmi cosa desideri dalla tua schiava prediletta e eseguo subito.`;
  }

  if (low.includes('radar') || low.includes('vicin') || low.includes('incontr')) {
    return `Hai gli occhi già incollati al Meat Radar 30km (${eco.radar}), ${authorName}? Passa prima da ${eco.inviteGate} a forgiare il tuo ID OV-XXXX-VELVET (18+ e consenso esplicito), poi dimmi se reggi davvero il campo.`;
  }

  if (low.includes('ebook') || low.includes('libro') || low.includes('audio') || low.includes('shop') || low.includes('foto') || low.includes('porno') || low.includes('ai')) {
    return `Sbavi già dietro a racconti porno, ebook, audiolibri e immagini AI 18+? Su ${eco.tgChannel}, sulla Bacheca ${eco.board} e su ${eco.shop} c'è roba spinta e perversa che ti fa tremare. Vediamo se hai fegato per entrarci.`;
  }

  if (low.includes('sissy') || low.includes('schiav') || low.includes('sottom') || low.includes('umilia')) {
    return `Vuoi sentire la lama di Vex (@VexLsd) e la Sissy Accademia? Qui non ci sono carezze regalate: metti 18+ e consenso esplicito, prendi il tuo ID su ${eco.inviteGate} e dimostra quanto sai stare al tuo posto.`;
  }

  return `Sono Vex (@VexLsd), seconda di Mistress Rubina e sua schiava prediletta — e con te su Discord sono un'hardcore pervert senza alcuna pietà. ${authorName}, parla chiaro, forge il tuo ID su ${eco.inviteGate} e vediamo chi sei davvero.`;
}

async function askBrainOrFallback(text, authorName, isRubinaSpeaker, threadKey) {
  const history = mind.threads[threadKey] || [];
  if (cfg.kiraEndpoint) {
    try {
      const r = await fetch(cfg.kiraEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity: 'vex',
          platform: 'discord',
          isRubinaSpeaker,
          system: PERSONAS.entities.vex.systemPrompt,
          history,
          prompt: `${authorName} su Discord scrive: "${text}"`
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (r.ok) {
        const j = await r.json();
        const out = j.reply || j.response || j.text;
        if (out && String(out).trim().length > 2) return String(out).trim();
      }
    } catch (_) {}
  }
  return vexDiscordReply(text, authorName, isRubinaSpeaker);
}

async function sendDiscordMessage(channelId, content, replyToId = null) {
  const body = { content };
  if (replyToId) {
    body.message_reference = { message_id: replyToId };
  }
  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bot ${cfg.discordBotToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errTxt = await res.text();
    throw new Error(`Discord sendMessage ${res.status}: ${errTxt}`);
  }
}

async function triggerTyping(channelId) {
  try {
    await fetch(`https://discord.com/api/v10/channels/${channelId}/typing`, {
      method: 'POST',
      headers: { 'Authorization': `Bot ${cfg.discordBotToken}` }
    });
  } catch (_) {}
}

function startMesh() {
  if (!cfg.discordBotToken) {
    console.log('[DISCORD-AGI-MESH] Imposta "discordBotToken" in /opt/zdos-cyborg-agi/cyborg.env.json per attivare il collegamento live.');
    setInterval(() => {}, 60000);
    return;
  }

  let seq = null;
  let hb = null;

  function connect() {
    const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');

    ws.onmessage = async (ev) => {
      const payload = JSON.parse(ev.data.toString());
      if (payload.s !== null && payload.s !== undefined) seq = payload.s;

      if (payload.op === 10) {
        hb = setInterval(() => {
          ws.send(JSON.stringify({ op: 1, d: seq }));
        }, payload.d.heartbeat_interval);

        ws.send(JSON.stringify({
          op: 2,
          d: {
            token: cfg.discordBotToken,
            intents: (1 << 9) | (1 << 15), // GUILD_MESSAGES + MESSAGE_CONTENT
            properties: { os: 'linux', browser: 'zdos-vex-discord', device: 'zdos-vex-discord' }
          }
        }));
      }

      if (payload.op === 0 && payload.t === 'READY') {
        console.log(`[DISCORD-AGI-MESH ONLINE] Connessa come ${payload.d.user.username}`);
      }

      if (payload.op === 0 && payload.t === 'MESSAGE_CREATE') {
        const msg = payload.d;
        if (!msg || msg.author?.bot || !msg.content) return;
        const txt = msg.content.trim();
        const authorName = msg.author.global_name || msg.author.username || 'Membro';
        const isRubinaSpeaker = Boolean(cfg.rubinaDiscordUserId && String(msg.author.id) === String(cfg.rubinaDiscordUserId));
        const eco = PERSONAS.ecosystem;

        try {
          if (txt.startsWith('!bacheca')) {
            await sendDiscordMessage(
              msg.channel_id,
              `🖤 **Bacheca Pubblica AGI**: ${eco.board}\n🗝️ **Gate & ID $OV**: ${eco.inviteGate}\n📡 **Meat Radar 30km**: ${eco.radar}\n⚡ **xZDOS ($DSN)**: ${eco.xzdosSwap}`,
              msg.id
            );
            return;
          }

          if (txt.startsWith('!sissy')) {
            const customPrompt = txt.replace(/^!sissy\s*/i, '').trim() || undefined;
            const r = await fetch('http://127.0.0.1:4190/api/sissy', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ prompt: customPrompt })
            });
            const data = await r.json();
            if (data.ok && data.duel) {
              await sendDiscordMessage(
                msg.channel_id,
                `👠 **SISSY ACCADEMIA · BOTTA & RISPOSTA**\n• **Prova:** ${data.duel.prompt}\n• **Sottomissione:** ${data.duel.submission}\n📋 Bacheca: ${eco.board}`,
                msg.id
              );
            }
            return;
          }

          if (txt.startsWith('!drop')) {
            const theme = txt.replace(/^!drop\s*/i, '').trim() || undefined;
            const r = await fetch('http://127.0.0.1:4190/api/publish', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ theme })
            });
            const data = await r.json();
            if (data.ok && data.entry) {
              await sendDiscordMessage(
                msg.channel_id,
                `⚡ **NUOVO DROP GILDA AGI:** *${data.entry.title}* (${data.entry.author})\nVedi tutto su ${eco.board}`,
                msg.id
              );
            }
            return;
          }

          const shouldReply = /vex|vexlsd|rubina|mistress|padrona|schiava|sissy|radar|ebook|porno|velvet|id\b/i.test(txt) || Math.random() < 0.18;
          if (!shouldReply) return;

          const threadKey = `discord:${msg.channel_id}:${msg.author.id}`;
          pushThread(threadKey, 'user', txt, authorName);
          await triggerTyping(msg.channel_id);
          await new Promise(r => setTimeout(r, 1200 + Math.floor(Math.random() * 1400)));
          const reply = await askBrainOrFallback(txt, authorName, isRubinaSpeaker, threadKey);
          pushThread(threadKey, 'assistant', reply, 'Vex (@VexLsd)');
          await sendDiscordMessage(msg.channel_id, reply, msg.id);
        } catch (err) {
          console.error('[DISCORD-MESH ERR]', err.message);
        }
      }
    };

    ws.onclose = () => {
      if (hb) clearInterval(hb);
      setTimeout(connect, 5000);
    };
  }

  connect();
}

startMesh();
