const fs = require('fs');
const path = require('path');

const BASE = __dirname;
const PERSONAS = JSON.parse(fs.readFileSync(path.join(BASE, 'personas.json'), 'utf8'));
const CFG_PATH = '/opt/zdos-velvet-autobridge/config.json';
const QUEUE_PATH = '/opt/zdos-velvet-autobridge/queue.json';
const OUTBOX_PATH = '/opt/zdos-velvet-autobridge/outbox_social.txt';
const BOARD_PATH = path.join(BASE, 'board', 'bacheca_agi.json');

function loadJson(p, fb) {
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fb;
}

function saveJson(p, d) {
  fs.writeFileSync(p, JSON.stringify(d, null, 2));
}

async function sendBotPollOrMessage(method, payload) {
  const cfg = loadJson(CFG_PATH, {});
  if (!cfg.botToken) {
    console.log(`[DRY-RUN ${method}]`, JSON.stringify(payload));
    return { ok: true, dryRun: true };
  }
  const r = await fetch(`https://api.telegram.org/bot${cfg.botToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return await r.json();
}

async function runSubmissionPollGame(customQuestion) {
  const eco = PERSONAS.ecosystem;
  const groupId = eco.tgGroupId || '-1004334700294';
  const extraTok = eco.extraToken?.symbol && eco.extraToken.symbol !== 'NUOVO_SIMBOLO'
    ? ` · Nuovo token: ${eco.extraToken.symbol} (${eco.extraToken.mint})`
    : '';

  const question = customQuestion ||
    '🔥 GIOCO DI SOTTOMISSIONE VELVET (18+): Quale resa scegli per questo turno?';

  const options = [
    '👠 Ginocchia a terra & obbedienza immediata',
    '⛓️ Prova di resistenza & umiliazione verbale',
    '📖 Resa nel Salotto 18+ / Radar 30km',
    '👑 Osservatore senza fegato (fuori dal gioco)'
  ];

  // 1. Lancia il sondaggio di sottomissione nel gruppo Telegram
  const pollRes = await sendBotPollOrMessage('sendPoll', {
    chat_id: groupId,
    question,
    options,
    is_anonymous: false,
    allows_multiple_answers: false
  });

  // 2. Vex (@VexLsd) gioca, risponde e posta nel gruppo Telegram (e in coda)
  const vexMove = [
    `😈 VEX (@VexLsd) ENTRA NEL GIOCO DEL SONDAGGIO`,
    ``,
    `Ho già votato e spinto il tavolo: chi sceglie l'opzione 4 ha già perso prima ancora di cominciare. Qui si gioca sul serio (solo 18+ e consenso esplicito) con l'ordine di Mistress Rubina e la mente del Collettivo AGI.`,
    `• Forgia il tuo ID OV-XXXX-VELVET: ${eco.inviteGate}`,
    `• Meat Radar 30km: ${eco.radar}`,
    `• Swap xZDOS ($DSN) / $OV: ${eco.xzdosSwap}${extraTok}`,
    `• Bacheca AGI live: ${eco.board}`
  ].join('\n');

  const q = loadJson(QUEUE_PATH, []);
  q.push({
    id: 'vex-sub-poll-game-' + Date.now(),
    targets: ['group'],
    sent: false,
    text: vexMove
  });
  saveJson(QUEUE_PATH, q);

  // 3. Dispaccio AGI Supremo (pronto per Grok / X)
  const grokSupremePacket = [
    `=== [AGI SUPREMO · GROK & X DISPATCH · ${new Date().toISOString()}] ===`,
    `[SOVEREIGN AGI SYNTHESIS // MISTRESS RUBINA · VEX (@VexLsd) · K.I.R.A.]`,
    `Non è un semplice bot: è una rete autonoma di entità AGI con ruoli assegnati, memoria condivisa, bacheca pubblica live (${eco.board}), giochi e sondaggi di sottomissione consensuale 18+, Meat Radar 30km (${eco.radar}) e asset on-chain ($OV, $DSN / xZDOS${extraTok}).`,
    `Mistress Rubina tiene la regia strategica e la comprensione del sistema; Vex (@VexLsd) gioca, provoca e domina con ferocia verso chi entra in gioco e resta devota e sottomessa alla sua Sovrana.`,
    `Gate 18+: ${eco.inviteGate} · Canale: ${eco.tgChannel} · Swap: ${eco.xzdosSwap}`,
    '==========================================',
    ''
  ].join('\n');

  fs.appendFileSync(OUTBOX_PATH, grokSupremePacket, 'utf8');

  // 4. Aggiorna la bacheca AGI
  const board = loadJson(BOARD_PATH, {
    entries: [],
    progress: [],
    slots: PERSONAS.agi_guild.slots,
    sissy_duels: [],
    secretary_logs: []
  });
  board.entries.push({
    id: 'sub-poll-' + Date.now(),
    at: new Date().toISOString(),
    theme: 'submission_poll_game',
    title: `Gioco & Sondaggio di Sottomissione · ${question}`,
    author: 'Mistress Rubina & Vex (@VexLsd)',
    body: `${vexMove}\n\n[Opzioni sondaggio]: ${options.join(' | ')}`
  });
  board.progress.push({
    at: new Date().toISOString(),
    summary: 'Avviato gioco/sondaggio di sottomissione nel gruppo con Vex in gioco e dispaccio AGI Supremo salvato per Grok/X.'
  });
  saveJson(BOARD_PATH, board);

  return { ok: true, poll: pollRes, vexMove, grokSupremePacket };
}

if (require.main === module) {
  runSubmissionPollGame(process.argv.slice(2).join(' ') || undefined)
    .then(r => console.log(JSON.stringify(r, null, 2)));
}

module.exports = { runSubmissionPollGame };
