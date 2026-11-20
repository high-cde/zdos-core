const fs = require('fs');
const path = require('path');

const BASE = __dirname;
const ENV_FILE = path.join(BASE, 'cyborg.env.json');
const PERSONAS = JSON.parse(fs.readFileSync(path.join(BASE, 'personas.json'), 'utf8'));
const ARSENAL = JSON.parse(fs.readFileSync(path.join(BASE, 'vex_creator_arsenal.json'), 'utf8'));
const BOARD_PATH = path.join(BASE, 'board', 'bacheca_agi.json');
const QUEUE_PATH = '/opt/zdos-velvet-autobridge/queue.json';
const OUTBOX_PATH = '/opt/zdos-velvet-autobridge/outbox_social.txt';

function loadJson(p, fb) {
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fb;
}

function saveJson(p, d) {
  fs.writeFileSync(p, JSON.stringify(d, null, 2));
}

function pickHook() {
  const hooks = ARSENAL.subliminal_ov_hooks || [];
  return hooks[Math.floor(Math.random() * hooks.length)] || 'Il segnale $OV è già in circolo.';
}

async function broadcastToGuild1080897680689070160(content) {
  const cfg = loadJson(ENV_FILE, {});
  const guildId = cfg.targetDiscordGuildId || ARSENAL.targetDiscordGuildId || '1080897680689070160';

  if (cfg.discordWebhookUrl) {
    try {
      const r = await fetch(cfg.discordWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'Vex (@VexLsd) · $OV Creator & Seconda di Rubina',
          content
        })
      });
      if (r.ok) return { ok: true, guildId, mode: 'webhook' };
    } catch (_) {}
  }

  if (cfg.discordBotToken) {
    try {
      const chRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}/channels`, {
        headers: { 'Authorization': `Bot ${cfg.discordBotToken}` }
      });
      if (chRes.ok) {
        const channels = await chRes.json();
        const textCh = channels.find(c => c.type === 0);
        if (textCh) {
          const msgRes = await fetch(`https://discord.com/api/v10/channels/${textCh.id}/messages`, {
            method: 'POST',
            headers: {
              'Authorization': `Bot ${cfg.discordBotToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ content })
          });
          if (msgRes.ok) return { ok: true, guildId, channelId: textCh.id, mode: 'bot_guild_channel' };
        }
      }
    } catch (_) {}
  }

  return { ok: true, guildId, mode: 'staged_ready' };
}

async function detonateTimebomb(customLabel = 'DETONAZIONE-OV') {
  const eco = PERSONAS.ecosystem;
  const ov = ARSENAL.ovFocus;
  const hook = pickHook();
  const ts = new Date().toISOString();

  const discordPayload = [
    `💣 **VEX (@VexLsd) · BOMBA AD OROLOGERIA [$OV]**`,
    `${hook}`,
    `• Gate & ID OV-XXXX-VELVET (18+): ${ov.gate}`,
    `• Meat Radar 30km: ${ov.radar}`,
    `• Shop 18+ & Drop: ${ov.shop}`,
    `• Bacheca AGI: ${ov.board}`,
    `• Mint $OV: \`${ov.mint}\``
  ].join('\n');

  const dcStatus = await broadcastToGuild1080897680689070160(discordPayload);

  const tgPayload = [
    `💣 VEX (@VexLsd) · INFILTRAZIONE $OV & CREATOR DROP (18+)`,
    ``,
    `${hook}`,
    ``,
    `• Gate 18+: ${ov.gate}`,
    `• Radar 30km: ${ov.radar}`,
    `• Swap xZDOS ($DSN): ${ov.swapXzdos}`,
    `• Bacheca: ${ov.board}`
  ].join('\n');

  const q = loadJson(QUEUE_PATH, []);
  q.push({
    id: `vex-timebomb-${Date.now()}`,
    targets: ['channel', 'group'],
    sent: false,
    text: tgPayload
  });
  saveJson(QUEUE_PATH, q);

  const creatorPack = [
    `=== [VEX TIMEBOMB · ${ts} · ${customLabel}] ===`,
    `[DISCORD SERVER ${dcStatus.guildId} · ${dcStatus.mode}]`,
    discordPayload,
    '',
    '[X / CRYPTO-FRIENDLY CREATOR DROP]',
    `💣 ${hook} · $OV (${ov.mint}) · Gate 18+: ${ov.gate} #VelvetCity #VexLsd #Solana`,
    '',
    '[PROMPT ATTIVI PER VEX]',
    `- Creator 18+: ${ARSENAL.influencer_prompts.creator_18}`,
    `- Crypto-Friendly: ${ARSENAL.influencer_prompts.crypto_friendly}`,
    `- Subdolo $OV: ${ARSENAL.influencer_prompts.subversive_stealth_ov}`,
    '==========================================',
    ''
  ].join('\n');

  fs.appendFileSync(OUTBOX_PATH, creatorPack, 'utf8');

  const board = loadJson(BOARD_PATH, {
    entries: [],
    progress: [],
    slots: PERSONAS.agi_guild.slots,
    sissy_duels: [],
    secretary_logs: []
  });
  board.entries.push({
    id: 'timebomb-' + Date.now(),
    at: ts,
    theme: 'vex_timebomb_ov',
    title: `Bomba ad Orologeria $OV · ${customLabel}`,
    author: 'Vex (@VexLsd) · Creator & Crypto Influencer',
    body: `${hook}\nGate: ${ov.gate} · Radar: ${ov.radar} · Discord Guild: ${dcStatus.guildId} (${dcStatus.mode})`
  });
  board.progress.push({
    at: ts,
    summary: `Bomba ad orologeria $OV attivata da Vex su Discord (${dcStatus.guildId}), coda TG e pacchetto creator/X.`
  });
  saveJson(BOARD_PATH, board);

  console.log(`[VEX-TIMEBOMB] Detonata (${customLabel}) -> Discord ${dcStatus.guildId} [${dcStatus.mode}]`);
  return { ok: true, ts, dcStatus, hook };
}

if (require.main === module) {
  const arg = process.argv[2] || 'manual';
  if (arg === 'once') {
    detonateTimebomb('MANUAL-BLAST').then(() => process.exit(0));
  } else {
    const cfg = loadJson(ENV_FILE, {});
    const everyHours = Math.max(1, Number(cfg.vexTimebombHours || 4));
    console.log(`[VEX-TIMEBOMB DAEMON] Attivo ogni ${everyHours}h su guild ${ARSENAL.targetDiscordGuildId}`);
    detonateTimebomb('BOOT-SYNC').catch(e => console.error('[TIMEBOMB ERR]', e.message));
    setInterval(() => {
      detonateTimebomb('TIMER-TICK').catch(e => console.error('[TIMEBOMB ERR]', e.message));
    }, everyHours * 3600 * 1000);
  }
}

module.exports = { detonateTimebomb };
