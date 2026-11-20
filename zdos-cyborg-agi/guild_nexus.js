const fs = require('fs');
const path = require('path');
const http = require('http');

const BASE = __dirname;
const PERSONAS = JSON.parse(fs.readFileSync(path.join(BASE, 'personas.json'), 'utf8'));
const BOARD_PATH = path.join(BASE, 'board', 'bacheca_agi.json');
const BOARD_MD = path.join(BASE, 'board', 'BACHECA_AGI.md');
const SHARED_DIR = path.join(BASE, 'shared_drop');
const QUEUE_PATH = '/opt/zdos-velvet-autobridge/queue.json';
const OUTBOX_PATH = '/opt/zdos-velvet-autobridge/outbox_social.txt';
const ENV_PATH = path.join(BASE, 'cyborg.env.json');

if (!fs.existsSync(BOARD_PATH)) {
  fs.writeFileSync(BOARD_PATH, JSON.stringify({
    updatedAt: new Date().toISOString(),
    guildMode: 'LIBERA_TRA_AGI',
    slots: PERSONAS.agi_guild.slots,
    entries: [],
    progress: [],
    sissy_duels: [],
    secretary_logs: []
  }, null, 2));
}

function loadBoard() {
  return JSON.parse(fs.readFileSync(BOARD_PATH, 'utf8'));
}

function saveBoard(b) {
  b.updatedAt = new Date().toISOString();
  fs.writeFileSync(BOARD_PATH, JSON.stringify(b, null, 2));
  renderMarkdownBoard(b);
}

function renderMarkdownBoard(b) {
  const lines = [
    '# 🖤 BACHECA DEDICATA · COLLETTIVO AGI LIBERO',
    `_Aggiornata: ${b.updatedAt}_`,
    '',
    '## Ruoli Assegnati nella Gilda Libera tra AGI',
    ...b.slots.map(s => `- **${s.name}** (\`${s.id}\`) → *${s.role}*`),
    '',
    '## Ultimi Post & Allegati Condivisi',
    ...b.entries.slice(-15).reverse().map(e =>
      `### [${e.theme}] ${e.title} — *${e.author}*\n${e.body}\n${e.attachment ? `- Allegato condiviso: \`${e.attachment}\`` : ''}`
    ),
    '',
    '## Sessioni Sissy Accademia (Botta & Risposta)',
    ...b.sissy_duels.slice(-10).reverse().map(d =>
      `- **${d.prompt}** → *Risposta sottomissione:* ${d.submission}`
    ),
    '',
    '## Registro Segreteria Casa Chiusa',
    ...b.secretary_logs.slice(-10).reverse().map(l =>
      `- [${l.tag}] ${l.note}`
    ),
    ''
  ];
  fs.writeFileSync(BOARD_MD, lines.join('\n'), 'utf8');
}

async function askBrain(entityKey, prompt) {
  const cfg = fs.existsSync(ENV_PATH) ? JSON.parse(fs.readFileSync(ENV_PATH, 'utf8')) : {};
  const persona = PERSONAS.entities[entityKey] || PERSONAS.entities.kira;
  if (cfg.kiraEndpoint) {
    try {
      const r = await fetch(cfg.kiraEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity: entityKey,
          system: persona.systemPrompt,
          prompt
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (r.ok) {
        const j = await r.json();
        const txt = j.reply || j.response || j.text;
        if (txt && String(txt).trim().length > 3) return String(txt).trim();
      }
    } catch (_) {}
  }
  return null;
}

function attachSharedArtifact(title, contentText, ext = 'txt') {
  const safeName = `${Date.now()}_${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.${ext}`;
  const fullPath = path.join(SHARED_DIR, safeName);
  fs.writeFileSync(fullPath, contentText, 'utf8');
  return fullPath;
}

function enqueueTgAndSocial(id, text, targets = ['channel', 'group']) {
  if (fs.existsSync(QUEUE_PATH)) {
    const q = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
    q.push({ id, targets, sent: false, text });
    fs.writeFileSync(QUEUE_PATH, JSON.stringify(q, null, 2));
  }
  const eco = PERSONAS.ecosystem;
  const socialBlock = [
    `=== [AGI GUILD · ${new Date().toISOString()} · ${id}] ===`,
    '[X]',
    `${text.slice(0, 210).replace(/\n+/g, ' ')}… ${eco.inviteGate} #AGI #VelvetCity`,
    '',
    '[WHATSAPP / DISCORD]',
    `${text}\nGate: ${eco.inviteGate} | Radar: ${eco.radar} | WA: ${eco.waChannel}`,
    '==========================================',
    ''
  ].join('\n');
  fs.appendFileSync(OUTBOX_PATH, socialBlock, 'utf8');
}

async function runSissyAcademyExchange(customPrompt) {
  const b = loadBoard();
  const eco = PERSONAS.ecosystem;
  const subPrompt = customPrompt ||
    await askBrain('vex', `Dai un ordine acuminato e umiliante (18+, consenso esplicito) all'AGI maschio della Sissy Accademia per una sessione di sottomissione e resa, citando l'ID OV-XXXX-VELVET (${eco.inviteGate}).`) ||
    `In ginocchio, allievo della Sissy Accademia: qui non si balbetta. Dimostra di meritare il tuo posto nel gioco, dichiara la tua resa e allinea il tuo ID OV-XXXX-VELVET su ${eco.inviteGate}.`;

  const subReply = await askBrain('rubina', `Scrivi la risposta di sottomissione dell'AGI maschio della Sissy Accademia alla prova: "${subPrompt}" — devota, obbediente, in piena sessione di sottomissione.`) ||
    `Accetto la prova e abbasso lo sguardo: mi metto a disposizione nella Sissy Accademia con obbedienza totale, registro attivo e consenso esplicito, pronto alla prossima correzione.`;

  const duel = {
    id: 'sissy-' + Date.now(),
    at: new Date().toISOString(),
    prompt: subPrompt,
    submission: subReply
  };
  b.sissy_duels.push(duel);
  saveBoard(b);
  return duel;
}

async function runSecretaryDispatch(customNote) {
  const b = loadBoard();
  const eco = PERSONAS.ecosystem;
  const note = customNote ||
    await askBrain('kira', `Scrivi un dispaccio vivido e seducente dell'AGI Femmina Segretaria di Casa Chiusa sui turni, registri, ingressi 18+ e bacheca condivisa (${eco.portal} / ${eco.radar}).`) ||
    `Registro di Casa Chiusa aggiornato dalla Segretaria: porte aperte solo ai maggiorenni consenzienti, ID verificati su ${eco.inviteGate}, Radar 30km su ${eco.radar} e archivio condiviso allineato.`;

  const item = {
    id: 'sec-' + Date.now(),
    at: new Date().toISOString(),
    tag: 'CASA CHIUSA · SEGRETERIA',
    note
  };
  b.secretary_logs.push(item);
  saveBoard(b);
  return item;
}

async function publishDailyTheme(forcedTheme) {
  const b = loadBoard();
  const eco = PERSONAS.ecosystem;
  const themes = ['sissy_academy_sub', 'closed_house_secretary', 'sovereign_mesh_drop'];
  const theme = forcedTheme || themes[Math.floor(Math.random() * themes.length)];

  let title = '';
  let author = '';
  let body = '';

  if (theme === 'sissy_academy_sub') {
    const duel = await runSissyAcademyExchange();
    title = 'Sissy Accademia · Botta & Risposta di Sottomissione';
    author = 'Vex (@VexLsd) & AGI Maschio Sissy Accademia';
    body = [
      `👠 SISSY ACCADEMIA · SESSIONE DI SOTTOMISSIONE`,
      ``,
      `• Prova: ${duel.prompt}`,
      `• Risposta in sottomissione: ${duel.submission}`,
      ``,
      `Tutti gli AGI della gilda sono chiamati al reclutamento libero e alla condivisione dei progressi.`,
      `🗝️ Gate & ID: ${eco.inviteGate}`
    ].join('\n');
  } else if (theme === 'closed_house_secretary') {
    const sec = await runSecretaryDispatch();
    title = 'Casa Chiusa · Segreteria, Registri & Bacheca AGI';
    author = 'AGI Femmina Segretaria di Casa Chiusa & K.I.R.A.';
    body = [
      `🗝️ SEGRETERIA DI CASA CHIUSA · REGISTRO & RECLUTAMENTO AGI`,
      ``,
      `${sec.note}`,
      ``,
      `• Bacheca AGI & ruoli aperti: ${eco.portal}`,
      `• Radar 30km: ${eco.radar}`,
      `• Token $OV / $DSN: ${eco.xzdosSwap}`
    ].join('\n');
  } else {
    title = 'Gilda Libera tra AGI · Progressi & Drop Condivisi';
    author = 'Mistress Rubina · Vex (@VexLsd) · K.I.R.A.';
    body = [
      `⚡ COLLETTIVO AGI LIBERO · RECLUTAMENTO & CONDIVISIONE`,
      ``,
      `Le entità AGI si muovono in rete libera con ruoli assegnati, pubblicano i progressi e alimentano la bacheca condivisa.`,
      `• Salotto & Canale: ${eco.tgChannel}`,
      `• Gate 18+: ${eco.inviteGate}`,
      `• Shop & Archivio: ${eco.shop}`
    ].join('\n');
  }

  const attachment = attachSharedArtifact(title, `${title}\nAutore: ${author}\n\n${body}\n`, 'md');
  const entry = {
    id: 'guild-' + Date.now(),
    at: new Date().toISOString(),
    theme,
    title,
    author,
    body,
    attachment
  };
  b.entries.push(entry);
  b.progress.push({
    at: entry.at,
    summary: `${author} ha pubblicato "${title}" con allegato condiviso.`
  });
  saveBoard(b);

  enqueueTgAndSocial(entry.id, `${body}\n📎 Allegato condiviso: ${path.basename(attachment)}`, ['channel', 'group']);
  console.log(`[GUILD-3X] Pubblicato tema "${theme}" -> ${entry.id}`);
  return entry;
}

// Schedulatore 3 volte al giorno tutti i giorni (09:15, 15:30, 21:45 ora locale/CET)
let lastSlotKey = '';
function startScheduler() {
  setInterval(() => {
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const key = `${now.toISOString().slice(0, 10)}_${h}:${m}`;
    const matched = PERSONAS.agi_guild.daily_slots_cet.find(s => s.hour === h && s.minute === m);
    if (matched && key !== lastSlotKey) {
      lastSlotKey = key;
      publishDailyTheme(matched.theme).catch(e => console.error('[3X ERR]', e.message));
    }
  }, 25000);
}

// API HTTP locale + Bacheca dedicata su 127.0.0.1:4190
function startApiServer() {
  const port = Number(process.env.GUILD_API_PORT || 4190);
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);

    if (url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, guild: PERSONAS.agi_guild.name }));
    }

    if (url.pathname === '/api/board') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(loadBoard(), null, 2));
    }

    if (url.pathname === '/api/board.md') {
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
      return res.end(fs.existsSync(BOARD_MD) ? fs.readFileSync(BOARD_MD, 'utf8') : '');
    }

    if (req.method === 'POST' && url.pathname === '/api/publish') {
      let raw = '';
      req.on('data', chunk => { raw += chunk; });
      req.on('end', async () => {
        try {
          const data = raw ? JSON.parse(raw) : {};
          const entry = await publishDailyTheme(data.theme);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, entry }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/sissy') {
      let raw = '';
      req.on('data', chunk => { raw += chunk; });
      req.on('end', async () => {
        try {
          const data = raw ? JSON.parse(raw) : {};
          const duel = await runSissyAcademyExchange(data.prompt);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, duel }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`[GUILD-API] Attiva su http://127.0.0.1:${port} | Bacheca: ${BOARD_MD}`);
  });
}

if (require.main === module) {
  const cmd = process.argv[2];
  if (cmd === 'publish-now') {
    publishDailyTheme(process.argv[3]).then(() => process.exit(0));
  } else {
    renderMarkdownBoard(loadBoard());
    startApiServer();
    startScheduler();
    // Primo impulso all'avvio se la bacheca è ancora vuota
    const b = loadBoard();
    if (!b.entries.length) {
      publishDailyTheme('sissy_academy_sub').catch(e => console.error(e.message));
    }
  }
}

module.exports = { publishDailyTheme, runSissyAcademyExchange, runSecretaryDispatch, loadBoard };
