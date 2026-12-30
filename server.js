/*
 * server.js — Express + Socket.io bootstrap.
 * Serverer /host, /screen, /team og statiske filer. Binder til 0.0.0.0 så andre
 * enheder på samme netværk (tablets, projektor) kan forbinde via maskinens LAN-IP.
 */
const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');

const { PNG } = require('pngjs');

const { register } = require('./src/server/socketHandlers');
const gs = require('./src/server/gameState');
const { getLanIp } = require('./src/server/util');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');

// Offentlig base-URL (virker bag proxy på fx Render).
function publicBase(req) {
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0];
  return `${proto}://${req.get('host')}`;
}

// Generér app-ikon (navy baggrund, guld hestesko) uden binære filer i repo'et.
function makeIcon(size) {
  const png = new PNG({ width: size, height: size });
  const navy = [31, 62, 99], gold = [201, 162, 39], cream = [250, 246, 234];
  const cx = size / 2, cy = size * 0.52, outerR = size * 0.34, innerR = size * 0.205, gapHalf = size * 0.12;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    let c = navy;
    const dx = x - cx, dy = y - cy, dist = Math.sqrt(dx * dx + dy * dy);
    const band = dist <= outerR && dist >= innerR;
    const gap = dy < -size * 0.02 && Math.abs(dx) < gapHalf;
    if (band && !gap) c = gold;
    png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.json({ limit: '5mb' }));
// v3.21 (F1): INGEN heuristisk browser-cache — js/css/html revalideres ved HVER load,
// så tablets og storskærme altid kører nyeste version efter et deploy (billeder må caches let).
app.use(express.static(PUBLIC, {
  redirect: false,
  setHeaders: (res, filePath) => {
    if (/\.(js|css|html|webmanifest|json)$/i.test(filePath)) res.setHeader('Cache-Control', 'no-cache');
    else res.setHeader('Cache-Control', 'public, max-age=3600');
  },
}));

const page = (name) => (req, res) => res.sendFile(path.join(PUBLIC, name, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } });
app.get('/', (req, res) => res.sendFile(path.join(PUBLIC, 'index.html')));
app.get('/host', page('host'));
app.get('/screen', page('screen'));
app.get('/team', page('team'));
app.get('/station', page('station'));
app.get('/loebsleder', page('loebsleder')); // v3.1: løbslederens tablet (stations-godkendelser)
app.get('/simulator', page('simulator')); // instruktør-træning: host + skærm + tablet på én side

// Netværksinfo til host (viser hvilke URL'er enhederne skal bruge).
app.get('/api/net', (req, res) => {
  const ip = getLanIp();
  res.json({ ip, port: PORT, base: `http://${ip}:${PORT}` });
});

// QR-kode til nem tablet-join (peger på det offentlige domæne).
app.get('/qr.png', async (req, res) => {
  try {
    const data = req.query.data || `${publicBase(req)}/team`;
    const buf = await QRCode.toBuffer(String(data), { width: 320, margin: 1, color: { dark: '#1F3E63', light: '#FAF6EA' } });
    res.type('png').send(buf);
  } catch (e) { res.status(500).end(); }
});

// App-ikon til PWA (installér på tablets).
app.get('/icon.png', (req, res) => {
  const file = path.join(PUBLIC, 'assets', 'app-ikon.png');
  if (fs.existsSync(file)) return res.sendFile(file);
  const size = Math.max(48, Math.min(1024, Number(req.query.size) || 512));
  try { res.type('png').send(makeIcon(size)); } catch (e) { res.status(500).end(); }
});

// ---------- v3.21 (B3): foto-kåring — teams uploader billeder af hest + staldskilt ----------
const rt = require('./src/server/realtime');
const cfg = require('./config/gameConfig');
const PHOTO_DIR = path.join(__dirname, 'data', 'photos');
app.post('/api/creative-photo', (req, res) => {
  try {
    const { code, teamId, kind, image } = req.body || {};
    const game = gs.getGame(String(code || '').toUpperCase());
    if (!game) return res.status(404).json({ ok: false, error: 'Ukendt spil.' });
    const team = gs.getTeam(game, teamId);
    if (!team) return res.status(404).json({ ok: false, error: 'Ukendt stald.' });
    if (!['hest', 'skilt'].includes(kind)) return res.status(400).json({ ok: false, error: 'Ukendt type.' });
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(image || ''));
    if (!m || m[1].length > 4 * 1024 * 1024) return res.status(400).json({ ok: false, error: 'Billedet kunne ikke læses (JPEG, maks ~3 MB).' });
    fs.mkdirSync(PHOTO_DIR, { recursive: true });
    fs.writeFileSync(path.join(PHOTO_DIR, `${game.code}-${team.id}-${kind}.jpg`), Buffer.from(m[1], 'base64'));
    const taskId = kind === 'hest' ? 'horseStyling' : 'stableSign';
    team.taskStatus[taskId] = Object.assign({}, team.taskStatus[taskId], { completed: true, photo: true, pending: false });
    const ts = team.taskStatus;
    if ((ts.horseStyling || {}).photo && (ts.stableSign || {}).photo) {
      team.derbyLicense = true;
      if (!team.creativeBasePaid) { // v3.21 (B3): ALLE der afleverer begge fotos får basispoint — top 3 får bonus i kåringen
        team.creativeBasePaid = true;
        team.racePoints = (team.racePoints || 0) + (cfg.creativeBasePoints || 2);
        gs.logEvent(game, `${team.stableName} afleverede fotos af hest + staldskilt (+${cfg.creativeBasePoints || 2} løbspoint).`);
      }
    } else {
      gs.logEvent(game, `${team.stableName} afleverede foto af ${kind === 'hest' ? 'hesten' : 'staldskiltet'}.`);
    }
    gs.saveGame(game);
    rt.pushState(game);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ ok: false, error: 'Noget gik galt ved upload.' }); }
});
app.get('/api/creative-photo', (req, res) => {
  const code = String(req.query.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const teamId = String(req.query.team || '').replace(/[^A-Za-z0-9_-]/g, '');
  const kind = req.query.kind === 'skilt' ? 'skilt' : 'hest';
  const f = path.join(PHOTO_DIR, `${code}-${teamId}-${kind}.jpg`);
  if (!fs.existsSync(f)) return res.status(404).end();
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(f);
});

register(io);
gs.loadGamesFromDisk();

server.listen(PORT, '0.0.0.0', () => {
  const ip = getLanIp();
  console.log('\n  🏇  Team Galoppen kører!');
  console.log('  ────────────────────────────────────────');
  console.log(`  Host   :  http://${ip}:${PORT}/host`);
  console.log(`  Skærm  :  http://${ip}:${PORT}/screen`);
  console.log(`  Tablet :  http://${ip}:${PORT}/team`);
  console.log('  (lokalt: brug http://localhost:' + PORT + '/…)');
  console.log('  ────────────────────────────────────────\n');
});
