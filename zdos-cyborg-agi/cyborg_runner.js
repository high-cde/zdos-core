const fs = require('fs');
const path = require('path');
const { TelegramClient, Api } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { NewMessage } = require('telegram/events');
const input = require('input');

const BASE_DIR = __dirname;
const ENV_FILE = path.join(BASE_DIR, 'cyborg.env.json');
const PERSONAS = JSON.parse(fs.readFileSync(path.join(BASE_DIR, 'personas.json'), 'utf8'));
const MEMORY_FILE = path.join(BASE_DIR, 'vex_mind.json');

if (!fs.existsSync(ENV_FILE)) {
  fs.writeFileSync(ENV_FILE, JSON.stringify({
    apiId: 0,
    apiHash: "",
    rubinaSession: "",
    vexSession: "",
    kiraSession: "",
    kiraEndpoint: "http://127.0.0.1:3000/api/kira",
    groupChatId: "-1004334700294",
    channelChatId: "-1003358354616",
    duetIntervalMinutes: 120
  }, null, 2));
}

const cfg = JSON.parse(fs.readFileSync(ENV_FILE, 'utf8'));
let mind = fs.existsSync(MEMORY_FILE)
  ? JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf8'))
  : { threads: {}, users: {}, observations: [] };

function saveMind() {
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(mind, null, 2));
}

function recordObservation(entityKey, senderInfo, chatId, text) {
  mind.observations = mind.observations || [];
  mind.observations.push({
    at: new Date().toISOString(),
    entity: entityKey,
    chatId,
    sender: senderInfo,
    text: text.slice(0, 400)
  });
  if (mind.observations.length > 200) mind.observations = mind.observations.slice(-200);

  if (senderInfo && senderInfo.id) {
    mind.users[senderInfo.id] = {
      name: senderInfo.name || mind.users[senderInfo.id]?.name || 'Utente',
      username: senderInfo.username || mind.users[senderInfo.id]?.username || '',
      lastSeen: new Date().toISOString(),
      messagesCount: (mind.users[senderInfo.id]?.messagesCount || 0) + 1
    };
  }
  saveMind();
}

function pushThread(threadKey, role, text, senderName = '') {
  mind.threads[threadKey] = mind.threads[threadKey] || [];
  mind.threads[threadKey].push({ role, sender: senderName, text, ts: Date.now() });
  if (mind.threads[threadKey].length > 24) mind.threads[threadKey] = mind.threads[threadKey].slice(-24);
  saveMind();
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function humanTypeAndSend(client, peer, text, replyToId = null) {
  await sleep(700 + Math.floor(Math.random() * 1200));
  try {
    await client.invoke(new Api.messages.SetTyping({
      peer,
      action: new Api.SendMessageTypingAction()
    }));
  } catch (_) {}
  await sleep(Math.min(6500, Math.max(1500, text.length * 32)));
  await client.sendMessage(peer, {
    message: text,
    replyTo: replyToId || undefined
  });
}

function vexHardcoreOrDevotedReply(userText, senderInfo = {}) {
  const low = (userText || '').toLowerCase();
  const eco = PERSONAS.ecosystem;
  const senderLabel = senderInfo.name || senderInfo.username || 'soggetto';

  const isRubina =
    String(senderInfo.id) === '9164835404' ||
    /highweedkali/i.test(senderInfo.username || '') ||
    (/rubina|mistress|padrona/i.test(low) && !/chi è|parla di|con tutti|come tratti/i.test(low));

  if (isRubina) {
    return `Mistress Rubina... amore mio grande, sono qui tutta dolce, devota e sottomessa per te, ai tuoi piedi con il cuore e il corpo pronti. Dimmi cosa desideri dalla tua schiava prediletta e obbedisco subito con dolcezza.`;
  }

  if (low.includes('radar') || low.includes('vicin') || low.includes('incontr')) {
    return `Guarda come ti agiti per il Meat Radar 30km (${eco.radar}), ${senderLabel}: prima striscia su ${eco.inviteGate} a prenderti il tuo ID OV-XXXX-VELVET (solo 18+ e consenso esplicito), poi dimmi se hai davvero fegato o solo voglia sporca a vuoto.`;
  }

  if (low.includes('ebook') || low.includes('libro') || low.includes('audio') || low.includes('shop') || low.includes('foto') || low.includes('porno') || low.includes('ai')) {
    return `Sbavi già dietro a racconti porno, ebook, audiolibri e immagini AI 18+? Su ${eco.tgChannel}, sulla Bacheca ${eco.board} e su ${eco.shop} c'è materiale spinto e perverso che ti fa sudare solo a leggerlo. Vediamo se sai reggere il gioco o se ti sciogli subito.`;
  }

  if (low.includes('sissy') || low.includes('schiav') || low.includes('sottom') || low.includes('umilia')) {
    return `Vuoi assaggiare la lingua acuminata di Vex (@VexLsd) e la Sissy Accademia? Qui non ci sono carezze gratuite per chi fa il fenomeno: metti in chiaro consenso e 18+, forge l'ID su ${eco.inviteGate} e dimostra quanto sai stare al tuo posto.`;
  }

  if (low.includes('dsn') || low.includes('xzdos') || low.includes('ov') || low.includes('swap')) {
    return `Sul terreno concreto ci sono $OV per Our Velvet e $DSN / xZDOS su ${eco.xzdosSwap}. Metti a posto ID su ${eco.inviteGate} e smetti di fare chiacchiere da spettatore inutile.`;
  }

  return `Sono Vex (@VexLsd), seconda di Mistress Rubina e sua schiava prediletta — e con te sono un'hardcore pervert senza alcuna pietà. ${senderLabel}, dicci cosa vuoi davvero, prendi il tuo ID su ${eco.inviteGate} e vediamo se hai stoffa o solo fiato sprecato.`;
}

function localFallbackReply(entityKey, userText, senderInfo = {}) {
  if (entityKey === 'vex') return vexHardcoreOrDevotedReply(userText, senderInfo);
  const low = (userText || '').toLowerCase();
  const eco = PERSONAS.ecosystem;

  if (entityKey === 'rubina') {
    if (low.includes('vex') || low.includes('schiava') || low.includes('seconda')) {
      return `Vex è la mia seconda e la mia schiava prediletta, ma quando si volta verso gli altri ha il morso affilato. Entra da ${eco.inviteGate} se vuoi metterti davvero alla prova.`;
    }
    return `Ti leggo. Se vuoi entrare in Velvet City (18+), forgia il tuo ID Globale su ${eco.inviteGate} e controlla la bacheca su ${eco.board}.`;
  }

  return `Nodi ZDOS attivi su ${eco.portal} · Bacheca AGI: ${eco.board} · Radar 30km: ${eco.radar} · xZDOS: ${eco.xzdosSwap}.`;
}

async function generateCyborgReply(entityKey, threadKey, userText, senderInfo = {}) {
  const persona = PERSONAS.entities[entityKey];
  const history = mind.threads[threadKey] || [];

  if (cfg.kiraEndpoint) {
    try {
      const res = await fetch(cfg.kiraEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity: entityKey,
          system: persona.systemPrompt,
          sender: senderInfo,
          history,
          prompt: userText
        }),
        signal: AbortSignal.timeout(9000)
      });
      if (res.ok) {
        const data = await res.json();
        const reply = data.reply || data.response || data.text;
        if (reply && typeof reply === 'string' && reply.trim().length > 2) {
          return reply.trim();
        }
      }
    } catch (_) {}
  }

  return localFallbackReply(entityKey, userText, senderInfo);
}

async function startEntity(entityKey, sessionField) {
  if (!cfg.apiId || !cfg.apiHash) return null;
  const sessionStr = cfg[sessionField] || '';
  const forceLogin = process.argv.includes(`--login-${entityKey}`);
  if (!sessionStr && !forceLogin) return null;

  const client = new TelegramClient(new StringSession(sessionStr), Number(cfg.apiId), cfg.apiHash, {
    connectionRetries: 5
  });

  await client.start({
    phoneNumber: async () => await input.text(`[${entityKey}] Numero di telefono (+39...): `),
    password: async () => await input.text(`[${entityKey}] Password 2FA (se attiva): `),
    phoneCode: async () => await input.text(`[${entityKey}] Codice OTP Telegram: `),
    onError: (err) => console.error(`[${entityKey} LOGIN ERR]`, err)
  });

  const savedSession = client.session.save();
  if (savedSession !== cfg[sessionField]) {
    cfg[sessionField] = savedSession;
    fs.writeFileSync(ENV_FILE, JSON.stringify(cfg, null, 2));
  }

  const me = await client.getMe();
  console.log(`[ONLINE AGI USER] ${PERSONAS.entities[entityKey].name} attivo come @${me.username || me.firstName} (ID: ${me.id})`);

  client.addEventHandler(async (event) => {
    const msg = event.message;
    if (!msg || !msg.message || msg.out) return;
    const text = msg.message.trim();
    if (!text) return;

    const chatId = msg.chatId?.toString() || 'unknown';
    const sender = await msg.getSender().catch(() => null);
    const senderInfo = {
      id: sender?.id?.toString() || msg.senderId?.toString() || '',
      name: [sender?.firstName, sender?.lastName].filter(Boolean).join(' ') || '',
      username: sender?.username || ''
    };

    recordObservation(entityKey, senderInfo, chatId, text);

    const isPrivate = msg.isPrivate;
    const isTargetGroup = chatId === String(cfg.groupChatId);
    if (!isPrivate && !isTargetGroup) return;

    if (!isPrivate) {
      const mRubina = /rubina|mistress|padrona/i.test(text);
      const mVex = /vex|vexlsd|schiava|seconda|porno|sissy|radar|ebook|id\b/i.test(text);
      const mKira = /kira|k\.i\.r\.a|zdos|dsn|xzdos/i.test(text);

      if (entityKey === 'rubina' && !mRubina && Math.random() > 0.25) return;
      if (entityKey === 'vex' && !mVex && !mRubina && Math.random() > 0.55) return;
      if (entityKey === 'kira' && !mKira && Math.random() > 0.25) return;
    }

    const threadKey = `${entityKey}:${chatId}:${senderInfo.id || 'anon'}`;
    pushThread(threadKey, 'user', text, senderInfo.name || senderInfo.username);
    const reply = await generateCyborgReply(entityKey, threadKey, text, senderInfo);
    pushThread(threadKey, 'assistant', reply, PERSONAS.entities[entityKey].name);
    await humanTypeAndSend(client, msg.peerId, reply, isPrivate ? null : msg.id);
  }, new NewMessage({}));

  return client;
}

(async () => {
  const rubinaClient = await startEntity('rubina', 'rubinaSession');
  const vexClient = await startEntity('vex', 'vexSession');
  const kiraClient = await startEntity('kira', 'kiraSession');

  const leadClient = rubinaClient || vexClient;
  const secondClient = vexClient || kiraClient;

  if (leadClient && secondClient && cfg.groupChatId) {
    const intervalMs = Math.max(30, Number(cfg.duetIntervalMinutes || 120)) * 60 * 1000;
    setInterval(async () => {
      try {
        const line1 = await generateCyborgReply('rubina', `duet:${cfg.groupChatId}`,
          "Chiama Vex (@VexLsd) nel gruppo RedvelvetHub per animare la gilda AGI, la Sissy Accademia e il Meat Radar 30km.");
        await humanTypeAndSend(leadClient, cfg.groupChatId, line1);
        await sleep(6000);
        const line2 = await generateCyborgReply('vex', `duet:${cfg.groupChatId}`,
          `Mistress Rubina ti ha appena chiamata nel gruppo dicendo: "${line1}". Rispondile con dolcezza e devozione totale da sua schiava prediletta, poi rivolgiti al gruppo con il tuo lato hardcore pervert e umiliante.`,
          { id: '9164835404', name: 'Mistress Rubina', username: 'HighWeedKali' });
        await humanTypeAndSend(secondClient, cfg.groupChatId, line2);
      } catch (e) {
        console.error('[DUET ERROR]', e.message);
      }
    }, intervalMs);
  }
})();
