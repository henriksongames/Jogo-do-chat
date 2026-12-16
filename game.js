// Arena da Live — jogo de arena para lives do TikTok.
// Tela vertical 1080x1920. Ajuste o balanceamento no objeto CFG logo abaixo.
(() => {
'use strict';

const W = 1080, H = 1920, TAU = Math.PI * 2;
const CX = 540, CY = 700;
const FONT = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
const PARAMS = new URLSearchParams(location.search);
const TRANSPARENT = PARAMS.get('transparent') === '1';

// ======================= CONFIGURAÇÃO DO JOGO =======================
const CFG = {
  roundSeconds: 180,     // duração máxima da rodada
  shrinkStart: 60,       // segundo em que a arena começa a encolher
  shrinkEnd: 165,        // segundo em que ela chega no tamanho mínimo
  arenaR: 470,           // raio inicial da arena
  minR: 250,             // raio final
  maxPlayers: 60,        // máximo de avatares na arena
  startHp: 100,
  baseSpeed: 120,
  hitDamage: 7,          // dano por pancada
  hitCooldown: 0.7,      // segundos entre pancadas de cada jogador
  likeHeal: 0.5,         // cura por curtida
  countdown: 5,          // contagem antes da rodada
  endScreen: 9,          // tempo da tela do vencedor
  maxGiftStack: 10,      // limite do multiplicador de presentes repetidos
  // Efeito do presente pelo valor em diamantes (de cada unidade):
  giftTiers: [
    { min: 1000, kind: 'nuke' },     // bomba que atinge todos
    { min: 200,  kind: 'meteors' },  // chuva de meteoros
    { min: 50,   kind: 'blast' },    // explosão em área
    { min: 10,   kind: 'rage' },     // fúria: dobro de dano e mais velocidade
    { min: 0,    kind: 'heal' },     // cura + escudo curto (Rosa etc.)
  ],
  // Força um efeito para um presente específico pelo nome (minúsculas):
  giftByName: { rose: 'heal' },
};

// ======================= UTILITÁRIOS =======================
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
if (TRANSPARENT) document.body.classList.add('transparent');
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = W * s + 'px';
  canvas.style.height = H * s + 'px';
}
addEventListener('resize', fit); fit();

const imgCache = new Map();
function loadImg(url) {
  if (!url) return null;
  if (imgCache.has(url)) return imgCache.get(url);
  const o = { img: new Image(), ok: false };
  o.img.referrerPolicy = 'no-referrer';
  o.img.onload = () => { o.ok = true; };
  o.img.onerror = () => { o.ok = false; };
  o.img.src = url;
  imgCache.set(url, o);
  return o;
}

// ======================= FUNDO E CHÃO (pré-renderizados) =======================
const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
(() => {
  const g = bg.getContext('2d');
  const l = g.createLinearGradient(0, 0, 0, H);
  l.addColorStop(0, '#05031a'); l.addColorStop(0.5, '#0c0733'); l.addColorStop(1, '#04020f');
  g.fillStyle = l; g.fillRect(0, 0, W, H);
  const r = g.createRadialGradient(CX, CY, 40, CX, CY, 780);
  r.addColorStop(0, 'rgba(90,60,255,.38)'); r.addColorStop(1, 'rgba(90,60,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, W, H);
})();

const floor = document.createElement('canvas'); floor.width = floor.height = 1000;
(() => {
  const g = floor.getContext('2d');
  const s = 44, hh = Math.sqrt(3) * s;
  g.strokeStyle = 'rgba(130,200,255,.22)'; g.lineWidth = 2;
  for (let col = -1; col * 1.5 * s < 1000 + s; col++) {
    for (let row = -1; row * hh < 1000 + hh; row++) {
      const x = col * 1.5 * s, y = row * hh + (Math.abs(col) % 2 ? hh / 2 : 0);
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 3 * k, px = x + s * Math.cos(a), py = y + s * Math.sin(a);
        if (k) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.closePath(); g.stroke();
    }
  }
})();

// ======================= ESTADO =======================
const players = new Map();
const fx = [];            // anéis, partículas, meteoros
const floaters = [];      // textos flutuantes
const feedLines = [];
let banner = null;
let state = 'waiting';    // waiting | countdown | running | ended
let roundNum = 0, roundT = 0, countT = 0, endT = 0;
let winner = null, shake = 0, curR = CFG.arenaR, clock = 0;
let winsMap = {};
let status = { mode: '', connected: false, user: '' };

const feed = (txt) => { feedLines.push({ txt, t: 9 }); if (feedLines.length > 6) feedLines.shift(); };
const announce = (text, sub, color = '#ffd54a') => { banner = { text, sub, color, t: 2.6 }; };
const floatText = (x, y, txt, color = '#fff', size = 30) => floaters.push({ x, y, txt, color, size, t: 1.1 });
function ring(x, y, r0, r1, color, life = 0.6) { fx.push({ k: 'ring', x, y, r0, r1, color, life, max: life }); }
function burst(x, y, color, n = 14, sp = 260) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = rand(sp * 0.3, sp);
    fx.push({ k: 'part', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: rand(3, 7), life: rand(0.4, 0.9), max: 0.9 });
  }
}

// ======================= JOGADORES =======================
function randomPos(margin = 60) {
  const a = rand(0, TAU), d = Math.sqrt(Math.random()) * Math.max(10, curR - margin);
  return { x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d };
}

function addPlayer(u) {
  let p = players.get(u.id);
  if (p) {
    if (u.name) p.name = u.name;
    if (u.avatar && u.avatar !== p.avatarUrl) { p.avatarUrl = u.avatar; p.img = loadImg(u.avatar); }
    p.lastActive = clock;
    return p;
  }
  if (players.size >= CFG.maxPlayers) {
    let victim = null;
    for (const q of players.values()) if (!victim || q.lastActive < victim.lastActive) victim = q;
    if (victim) players.delete(victim.id);
  }
  const pos = randomPos();
  p = {
    id: u.id, name: u.name || u.uniqueId || 'Jogador', avatarUrl: u.avatar || '', img: loadImg(u.avatar),
    x: pos.x, y: pos.y, vx: 0, vy: 0, r: 10, hp: CFG.startHp, maxHp: CFG.startHp, alive: true,
    kills: 0, shield: 0, rage: 0, dash: 0, cdHit: 0, cdDash: 0, cdShield: 0,
    wander: rand(0, TAU), spawn: 0, bubble: '', bubbleT: 0, hitFlash: 0, deadAt: 0,
    hue: hash(u.id) % 360, lastActive: clock,
  };
  players.set(p.id, p);
  feed(`${p.name} entrou na arena`);
  ring(p.x, p.y, 10, 80, '#5ad1ff', 0.7);
  return p;
}

const alivePlayers = () => [...players.values()].filter((p) => p.alive);

function damage(t, amount, src) {
  if (!t.alive || state !== 'running') return false;
  if (t.shield > 0) { floatText(t.x, t.y - t.r - 10, '🛡', '#7fe9ff', 34); return false; }
  t.hp -= amount; t.hitFlash = 0.15;
  floatText(t.x + rand(-10, 10), t.y - t.r - 10, '-' + Math.round(amount), '#ff5470', 28);
  if (t.hp <= 0) {
    t.hp = 0; t.alive = false; t.deadAt = clock;
    if (src && src !== t) { src.kills++; src.hp = Math.min(src.maxHp, src.hp + 10); feed(`💀 ${src.name} eliminou ${t.name}`); }
    else feed(`💀 ${t.name} caiu`);
    burst(t.x, t.y, '#ff5470', 22); shake = Math.max(shake, 8);
  }
  return true;
}

function heal(p, n) {
  if (!p.alive) return;
  const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + n);
  if (p.hp - before >= 1) floatText(p.x, p.y - p.r - 10, '+' + Math.round(p.hp - before), '#5dff9a', 28);
}

function revive(p, hp = 60) {
  const pos = randomPos();
  p.alive = true; p.hp = hp; p.shield = 3; p.x = pos.x; p.y = pos.y; p.vx = p.vy = 0; p.spawn = 0;
  ring(p.x, p.y, 10, 140, '#5dff9a', 0.8); burst(p.x, p.y, '#5dff9a', 18);
  feed(`✨ ${p.name} voltou à vida`);
}

function blast(p, radius = 280, dmg = 30) {
  ring(p.x, p.y, 20, radius, '#ffb347', 0.7); burst(p.x, p.y, '#ffb347', 26, 380); shake = Math.max(shake, 12);
  for (const q of players.values()) {
    if (q === p || !q.alive) continue;
    if (Math.hypot(q.x - p.x, q.y - p.y) <= radius + q.r) {
      if (damage(q, dmg, p)) { const d = Math.hypot(q.x - p.x, q.y - p.y) || 1; q.vx += (q.x - p.x) / d * 500; q.vy += (q.y - p.y) / d * 500; }
    }
  }
}

function meteors(p, n) {
  const enemies = alivePlayers().filter((q) => q !== p);
  for (let i = 0; i < n; i++) {
    const t = enemies.length ? enemies[Math.floor(Math.random() * enemies.length)] : null;
    const base = t ? { x: t.x, y: t.y } : randomPos();
    fx.push({ k: 'meteor', tx: clamp(base.x + rand(-60, 60), CX - curR, CX + curR), ty: base.y + rand(-60, 60), delay: i * 0.18, t: 0, dur: 0.55, owner: p, life: 99 });
  }
}

function nuke(p) {
  ring(CX, CY, 30, curR + 60, '#ff3b5c', 1.1); ring(CX, CY, 10, curR, '#ffffff', 0.7);
  shake = 30;
  for (const q of players.values()) if (q !== p && q.alive) { damage(q, 35, p); burst(q.x, q.y, '#ff8a5c', 10); }
  p.shield = 8; p.rage = 10;
}

function applyGift(p, giftName, diamonds, count) {
  count = clamp(count || 1, 1, CFG.maxGiftStack);
  const key = (giftName || '').toLowerCase();
  let kind = CFG.giftByName[key];
  if (!kind) kind = CFG.giftTiers.find((t) => diamonds >= t.min).kind;
  if (!p.alive && state === 'running') revive(p);
  const labels = { heal: 'CURA', rage: 'FÚRIA', blast: 'EXPLOSÃO', meteors: 'METEOROS', nuke: 'BOMBA' };
  switch (kind) {
    case 'heal': heal(p, 20 * count); p.shield = Math.max(p.shield, 1.5); ring(p.x, p.y, 10, 90, '#5dff9a', 0.6); break;
    case 'rage': p.rage = Math.max(p.rage, 8 + count * 2); p.hp = Math.min(p.maxHp, p.hp + 10); ring(p.x, p.y, 10, 110, '#ff8a2b', 0.6); break;
    case 'blast': for (let i = 0; i < Math.min(count, 3); i++) setTimeout(() => p.alive && blast(p), i * 350); break;
    case 'meteors': meteors(p, 6 + count * 2); break;
    case 'nuke': nuke(p); break;
  }
  feed(`🎁 ${p.name} enviou ${giftName} x${count}`);
  if (kind !== 'heal') announce(`${labels[kind]}!`, p.name, kind === 'nuke' ? '#ff3b5c' : '#ffd54a');
}

function cmdDash(p) {
  if (!p.alive || p.cdDash > 0) return;
  p.dash = 0.6; p.cdDash = 6; floatText(p.x, p.y - p.r - 10, '⚡', '#ffe14a', 34);
}
function cmdShield(p) {
  if (!p.alive || p.cdShield > 0) return;
  p.shield = Math.max(p.shield, 2); p.cdShield = 25; floatText(p.x, p.y - p.r - 10, '🛡', '#7fe9ff', 34);
}

// ======================= RODADAS =======================
function startRound() {
  roundNum++; roundT = 0; state = 'running';
  for (const p of players.values()) {
    const pos = randomPos();
    Object.assign(p, { x: pos.x, y: pos.y, vx: 0, vy: 0, hp: p.maxHp, alive: true, kills: 0, shield: 2, rage: 0, dash: 0 });
  }
  announce(`RODADA ${roundNum}`, 'Que vença o melhor!', '#5ad1ff');
}

function endRound() {
  const alive = alivePlayers().sort((a, b) => b.hp - a.hp || b.kills - a.kills);
  const w = alive[0] || null;
  winner = w ? { id: w.id, name: w.name, img: w.img, hue: w.hue, kills: w.kills } : null;
  state = 'ended'; endT = CFG.endScreen;
  if (w) { feed(`🏆 ${w.name} venceu a rodada!`); socket.emit('win', { id: w.id, name: w.name }); }
}

// ======================= ATUALIZAÇÃO =======================
function update(dt) {
  clock += dt;
  const targetR = (() => {
    if (state !== 'running' || roundT < CFG.shrinkStart) return CFG.arenaR;
    const k = clamp((roundT - CFG.shrinkStart) / (CFG.shrinkEnd - CFG.shrinkStart), 0, 1);
    return lerp(CFG.arenaR, CFG.minR, k);
  })();
  curR = lerp(curR, targetR, 1 - Math.pow(0.02, dt));

  const total = players.size;
  if (state === 'waiting' && total >= 2) { state = 'countdown'; countT = CFG.countdown; }
  else if (state === 'countdown') {
    if (total < 2) state = 'waiting';
    else { countT -= dt; if (countT <= 0) startRound(); }
  } else if (state === 'running') {
    roundT += dt;
    const alive = alivePlayers().length;
    if ((alive <= 1 && roundT > 2) || roundT >= CFG.roundSeconds) endRound();
  } else if (state === 'ended') {
    endT -= dt;
    if (endT <= 0) {
      winner = null; state = 'waiting';
      for (const p of players.values()) { p.alive = true; p.hp = p.maxHp; p.shield = 2; p.kills = 0; p.rage = 0; }
    }
  }

  const list = [...players.values()];
  const aliveCount = Math.max(1, list.filter((p) => p.alive).length);
  const wantR = clamp(curR * Math.sqrt(0.5 / aliveCount), 16, 40);

  for (const p of list) {
    p.r = lerp(p.r, wantR, 1 - Math.pow(0.01, dt));
    p.spawn = Math.min(1, p.spawn + dt * 2.5);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.bubbleT = Math.max(0, p.bubbleT - dt);
    if (!p.alive) continue;
    p.shield = Math.max(0, p.shield - dt); p.rage = Math.max(0, p.rage - dt); p.dash = Math.max(0, p.dash - dt);
    p.cdHit = Math.max(0, p.cdHit - dt); p.cdDash = Math.max(0, p.cdDash - dt); p.cdShield = Math.max(0, p.cdShield - dt);

    // alvo mais próximo (só luta durante a rodada)
    let target = null, best = Infinity;
    if (state === 'running') {
      for (const q of list) {
        if (q === p || !q.alive) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < best) { best = d; target = q; }
      }
    }
    p.wander += rand(-1, 1) * dt * 2.5;
    let dx = Math.cos(p.wander), dy = Math.sin(p.wander);
    if (target) {
      const vx = target.x - p.x, vy = target.y - p.y, d = Math.hypot(vx, vy) || 1;
      const flee = p.hp < p.maxHp * 0.25 && p.rage <= 0 && p.dash <= 0;
      const k = flee ? -1 : 1;
      dx = dx * 0.35 + (vx / d) * k; dy = dy * 0.35 + (vy / d) * k;
    }
    const m = Math.hypot(dx, dy) || 1;
    const sp = CFG.baseSpeed * (p.rage > 0 ? 1.35 : 1) * (p.dash > 0 ? 3.2 : 1) * (state === 'running' ? 1 : 0.6);
    const tvx = dx / m * sp, tvy = dy / m * sp, a = 1 - Math.exp(-4 * dt);
    p.vx = lerp(p.vx, tvx, a); p.vy = lerp(p.vy, tvy, a);
    p.x += p.vx * dt; p.y += p.vy * dt;
  }

  // colisões, empurrões e pancadas
  for (let i = 0; i < list.length; i++) {
    const a = list[i]; if (!a.alive) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j]; if (!b.alive) continue;
      let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 0.01, min = a.r + b.r;
      if (d < min) {
        dx /= d; dy /= d; const o = (min - d) / 2;
        a.x -= dx * o; a.y -= dy * o; b.x += dx * o; b.y += dy * o;
        if (state === 'running') { hit(a, b, dx, dy); hit(b, a, -dx, -dy); }
      }
    }
  }
  // limites da arena
  for (const p of list) {
    if (!p.alive) continue;
    const dd = Math.hypot(p.x - CX, p.y - CY), lim = curR - p.r - 4;
    if (dd > lim) {
      const nx = (p.x - CX) / dd, ny = (p.y - CY) / dd;
      p.x = CX + nx * lim; p.y = CY + ny * lim;
      const vn = p.vx * nx + p.vy * ny;
      if (vn > 0) { p.vx -= 2 * vn * nx; p.vy -= 2 * vn * ny; }
      p.wander = Math.atan2(-ny, -nx) + rand(-0.8, 0.8);
    }
  }

  // efeitos
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    if (f.k === 'meteor') {
      if (f.delay > 0) { f.delay -= dt; continue; }
      f.t += dt;
      if (f.t >= f.dur) {
        ring(f.tx, f.ty, 10, 120, '#ff8a2b', 0.5); burst(f.tx, f.ty, '#ffb347', 16, 320); shake = Math.max(shake, 10);
        for (const q of players.values()) if (q !== f.owner && q.alive && Math.hypot(q.x - f.tx, q.y - f.ty) < 100 + q.r) damage(q, 25, f.owner);
        fx.splice(i, 1);
      }
      continue;
    }
    f.life -= dt;
    if (f.k === 'part') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.96; f.vy *= 0.96; }
    if (f.life <= 0) fx.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) { floaters[i].t -= dt; floaters[i].y -= 40 * dt; if (floaters[i].t <= 0) floaters.splice(i, 1); }
  for (const l of feedLines) l.t -= dt;
  while (feedLines.length && feedLines[0].t <= 0) feedLines.shift();
  if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
  shake = Math.max(0, shake - dt * 30);
}

function hit(a, b, nx, ny) {
  if (a.cdHit > 0 || a.spawn < 1) return;
  a.cdHit = CFG.hitCooldown;
  const dmg = CFG.hitDamage * (a.rage > 0 ? 2 : 1) * (a.dash > 0 ? 1.8 : 1);
  if (damage(b, dmg, a)) { b.vx += nx * 260; b.vy += ny * 260; burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffe9a8', 4, 160); }
}

// ======================= DESENHO =======================
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function truncate(txt, maxW) {
  if (ctx.measureText(txt).width <= maxW) return txt;
  while (txt.length > 1 && ctx.measureText(txt + '…').width > maxW) txt = txt.slice(0, -1);
  return txt + '…';
}
function text(t, x, y, size, color = '#fff', align = 'center', weight = 800, stroke = true) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(5,3,26,.9)'; ctx.lineJoin = 'round'; ctx.strokeText(t, x, y); }
  ctx.fillStyle = color; ctx.fillText(t, x, y);
}
const hpColor = (k) => (k > 0.6 ? '#3dff8a' : k > 0.3 ? '#ffd23d' : '#ff4a5e');

function drawAvatar(p, x, y, r) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  if (p.img && p.img.ok) ctx.drawImage(p.img.img, x - r, y - r, r * 2, r * 2);
  else {
    ctx.fillStyle = `hsl(${p.hue},65%,42%)`; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = '#fff'; ctx.font = `800 ${r * 1.1}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((p.name || '?').trim().charAt(0).toUpperCase(), x, y + r * 0.05);
  }
  ctx.restore();
}

function drawArena() {
  const R = curR;
  if (R < CFG.arenaR - 2) {
    ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, CFG.arenaR + 12, 0, TAU); ctx.arc(CX, CY, R, 0, TAU, true);
    ctx.fillStyle = 'rgba(255,40,90,.16)'; ctx.fill('evenodd'); ctx.restore();
  }
  ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.clip();
  const g = ctx.createRadialGradient(CX, CY, 20, CX, CY, R);
  g.addColorStop(0, '#2c1d9a'); g.addColorStop(1, '#130b50');
  ctx.fillStyle = g; ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
  ctx.drawImage(floor, CX - 500, CY - 500);
  ctx.restore();
  ctx.save();
  ctx.shadowBlur = 30; ctx.shadowColor = '#5ad1ff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.stroke();
  ctx.shadowColor = '#ff4fd8'; ctx.strokeStyle = 'rgba(255,79,216,.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(CX, CY, R + 20, 0, TAU); ctx.stroke();
  ctx.restore();
}

function leaderOf(sorted) { const a = sorted[0]; return a && a.alive && state !== 'waiting' ? a : null; }

function drawPlayer(p, leader, showName) {
  const s = p.spawn < 1 ? 1 + 2.2 * Math.pow(p.spawn - 1, 3) + 1.2 * Math.pow(p.spawn - 1, 2) : 1; // easeOutBack
  const r = Math.max(2, p.r * s);
  ctx.save(); ctx.translate(p.x, p.y);
  if (!p.alive) { const k = 1 - (clock - p.deadAt) / 2; if (k <= 0) { ctx.restore(); return; } ctx.globalAlpha = 0.45 * k; }
  if (p.rage > 0) { ctx.shadowBlur = 25; ctx.shadowColor = '#ff8a2b'; ctx.strokeStyle = '#ff8a2b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0; }
  drawAvatar(p, 0, 0, r);
  if (p.hitFlash > 0) { ctx.fillStyle = `rgba(255,255,255,${p.hitFlash / 0.15 * 0.7})`; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); }
  ctx.lineWidth = 5; ctx.strokeStyle = hpColor(p.hp / p.maxHp); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  if (p.shield > 0) { ctx.shadowBlur = 18; ctx.shadowColor = '#7fe9ff'; ctx.strokeStyle = 'rgba(127,233,255,.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0; }
  if (p.alive) {
    const bw = r * 2, k = p.hp / p.maxHp;
    ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(-bw / 2, -r - 16, bw, 8);
    ctx.fillStyle = hpColor(k); ctx.fillRect(-bw / 2, -r - 16, bw * k, 8);
  }
  if (p === leader) text('👑', 0, -r - 34, 34, '#ffd54a', 'center', 800, false);
  if (p.alive && (showName || p === leader)) { ctx.font = `800 20px ${FONT}`; text(truncate(p.name, 150), 0, r + 20, 20); }
  if (p.bubbleT > 0 && p.bubble && p.alive) {
    ctx.font = `700 22px ${FONT}`; const w = Math.min(260, ctx.measureText(p.bubble).width + 24);
    ctx.globalAlpha = Math.min(1, p.bubbleT);
    ctx.fillStyle = 'rgba(255,255,255,.95)'; roundRect(-w / 2, -r - 76, w, 34, 12); ctx.fill();
    ctx.fillStyle = '#16113a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(truncate(p.bubble, w - 20), 0, -r - 59);
  }
  ctx.restore();
}

function drawFx() {
  for (const f of fx) {
    if (f.k === 'ring') {
      const k = 1 - f.life / f.max; ctx.save(); ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
      ctx.strokeStyle = f.color; ctx.lineWidth = 8; ctx.shadowBlur = 20; ctx.shadowColor = f.color;
      ctx.beginPath(); ctx.arc(f.x, f.y, lerp(f.r0, f.r1, k), 0, TAU); ctx.stroke(); ctx.restore();
    } else if (f.k === 'part') {
      ctx.save(); ctx.globalAlpha = clamp(f.life / f.max, 0, 1); ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, TAU); ctx.fill(); ctx.restore();
    } else if (f.k === 'meteor') {
      const k = clamp(f.t / f.dur, 0, 1);
      if (f.delay > 0) { ctx.save(); ctx.strokeStyle = 'rgba(255,90,60,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.tx, f.ty, 40 + Math.sin(clock * 20) * 4, 0, TAU); ctx.stroke(); ctx.restore(); continue; }
      const hx = lerp(f.tx - 260, f.tx, k), hy = lerp(f.ty - 900, f.ty, k);
      ctx.save(); ctx.strokeStyle = 'rgba(255,170,60,.8)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - 120, hy - 420 * 0.4); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = '#fff3c4'; ctx.shadowBlur = 25; ctx.shadowColor = '#ff8a2b';
      ctx.beginPath(); ctx.arc(hx, hy, 18, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,60,.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.tx, f.ty, 40 + 60 * (1 - k), 0, TAU); ctx.stroke(); ctx.restore();
    }
  }
  for (const t of floaters) { ctx.save(); ctx.globalAlpha = clamp(t.t / 0.5, 0, 1); text(t.txt, t.x, t.y, t.size, t.color); ctx.restore(); }
}

function drawHud(sorted) {
  const total = players.size, alive = sorted.filter((p) => p.alive).length;
  text('ARENA DA LIVE', CX, 62, 58, '#ffffff');
  text(`Rodada ${roundNum || '—'}`, 40, 62, 28, '#9db4ff', 'left', 700);
  text(`Vivos ${alive}/${total}`, W - 40, 62, 28, '#9db4ff', 'right', 700);
  // cronômetro
  ctx.save(); ctx.beginPath();
  [[380, 150], [420, 112], [660, 112], [700, 150], [660, 188], [420, 188]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fillStyle = 'rgba(10,8,40,.85)'; ctx.fill();
  ctx.shadowBlur = 20; ctx.shadowColor = '#ff3b5c'; ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
  let label = '--:--';
  if (state === 'running') { const s = Math.max(0, Math.ceil(CFG.roundSeconds - roundT)); label = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  else if (state === 'countdown') label = String(Math.max(1, Math.ceil(countT)));
  text(label, CX, 152, 54, '#ffd7de', 'center', 800, false);
  const st = status.mode === 'demo' ? '● MODO DEMO' : status.connected ? `● AO VIVO @${status.user}` : '○ conectando ao TikTok...';
  text(st, CX, 226, 24, status.connected ? '#5dff9a' : '#ffb347', 'center', 700);
}

function drawRanking(sorted) {
  const x0 = 40, y0 = 1340, gap = 16, w = (W - 80 - gap * 2) / 3, h = 76, vgap = 10;
  const top = sorted.slice(0, 15);
  top.forEach((p, i) => {
    const x = x0 + (i % 3) * (w + gap), y = y0 + Math.floor(i / 3) * (h + vgap);
    ctx.save(); if (!p.alive) ctx.globalAlpha = 0.55;
    ctx.fillStyle = 'rgba(12,10,50,.85)'; roundRect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = i === 0 ? '#ffd54a' : 'rgba(120,150,255,.5)'; ctx.lineWidth = i === 0 ? 3 : 2; ctx.stroke();
    text('#' + (i + 1), x + 14, y + h / 2, 26, i === 0 ? '#ffd54a' : '#9db4ff', 'left', 800, false);
    drawAvatar(p, x + 92, y + h / 2, 27);
    ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(truncate(p.name, w - 150), x + 128, y + 22);
    const bx = x + 128, bw = w - 128 - 14, k = p.hp / p.maxHp;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; roundRect(bx, y + 36, bw, 14, 7); ctx.fill();
    if (k > 0) { ctx.fillStyle = hpColor(k); roundRect(bx, y + 36, Math.max(10, bw * k), 14, 7); ctx.fill(); }
    ctx.font = `700 18px ${FONT}`; ctx.fillStyle = '#b9c6ff';
    ctx.fillText(p.alive ? `${Math.ceil(p.hp)} HP  •  ${p.kills} abates` : `eliminado  •  ${p.kills} abates`, bx, y + 64);
    ctx.restore();
  });
  if (!top.length) text('Mande uma mensagem no chat para entrar!', CX, y0 + 100, 34, '#9db4ff');
}

function drawFeed() {
  feedLines.slice(-5).forEach((l, i) => {
    ctx.save(); ctx.globalAlpha = clamp(l.t / 2, 0, 1);
    ctx.font = `700 28px ${FONT}`; text(truncate(l.txt, 980), 50, 1215 + i * 36, 28, '#fff', 'left', 700);
    ctx.restore();
  });
}

function drawLegend() {
  text('🌹 Rosa: cura   ⚡ 10+: fúria   💥 50+: explosão   ☄️ 200+: meteoros   ☢️ 1000+: bomba', CX, 1810, 25, '#cdd6ff', 'center', 700);
  text('Chat: !atacar  •  !escudo     Curtidas: curam     Presente: revive', CX, 1856, 25, '#9db4ff', 'center', 700);
}

function drawOverlays() {
  if (state === 'waiting') {
    text('Aguardando jogadores', CX, CY - 30, 56, '#ffffff');
    text('Mande uma mensagem no chat para entrar!', CX, CY + 40, 32, '#9db4ff');
  } else if (state === 'countdown') {
    text(String(Math.max(1, Math.ceil(countT))), CX, CY, 220, '#ffffff');
    text('Prepare-se!', CX, CY + 150, 42, '#5ad1ff');
  } else if (state === 'ended') {
    ctx.fillStyle = 'rgba(5,3,26,.72)'; ctx.fillRect(0, 0, W, H);
    if (winner) {
      const wr = 150, y = CY - 30;
      ctx.save(); ctx.shadowBlur = 50; ctx.shadowColor = '#ffd54a'; ctx.fillStyle = '#ffd54a'; ctx.beginPath(); ctx.arc(CX, y, wr + 12, 0, TAU); ctx.fill(); ctx.restore();
      drawAvatar(winner, CX, y, wr);
      text('👑', CX, y - wr - 40, 90, '#ffd54a', 'center', 800, false);
      text('VENCEDOR', CX, y + wr + 70, 72, '#ffd54a');
      text(truncate(winner.name, 900), CX, y + wr + 150, 52, '#ffffff');
      const w = winsMap[winner.id] ? winsMap[winner.id].wins : 1;
      text(`${winner.kills} abates  •  ${w} ${w === 1 ? 'vitória' : 'vitórias'}`, CX, y + wr + 210, 34, '#9db4ff');
    } else text('Empate! Ninguém sobreviveu.', CX, CY, 52);
    text(`Próxima rodada em ${Math.max(1, Math.ceil(endT))}s`, CX, CY + 480, 32, '#5ad1ff');
  }
  if (banner) {
    const k = clamp(banner.t / 2.6, 0, 1), s = 1 + (1 - Math.min(1, (2.6 - banner.t) * 6)) * 0.4;
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 3); ctx.translate(CX, 300); ctx.scale(s, s);
    ctx.shadowBlur = 30; ctx.shadowColor = banner.color;
    text(banner.text, 0, 0, 90, banner.color);
    ctx.shadowBlur = 0; text(banner.sub, 0, 70, 36, '#fff');
    ctx.restore();
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  if (!TRANSPARENT) ctx.drawImage(bg, 0, 0);
  const sorted = [...players.values()].sort((a, b) => (b.alive - a.alive) || (b.hp - a.hp) || (b.kills - a.kills));
  const leader = leaderOf(sorted);
  const showNames = sorted.filter((p) => p.alive).length <= 20;
  ctx.save();
  if (shake > 0) ctx.translate(rand(-shake, shake) * 0.5, rand(-shake, shake) * 0.5);
  drawArena();
  for (const p of sorted) if (!p.alive) drawPlayer(p, leader, false);
  for (const p of sorted) if (p.alive) drawPlayer(p, leader, showNames);
  drawFx();
  ctx.restore();
  drawHud(sorted); drawFeed(); drawRanking(sorted); drawLegend(); drawOverlays();
}

// ======================= REDE =======================
const socket = io();
socket.on('status', (s) => { status = s; });
socket.on('wins', (w) => { winsMap = w || {}; });
socket.on('evt', (e) => {
  const u = e.user; if (!u || !u.id) return;
  const p = addPlayer(u);
  switch (e.type) {
    case 'chat': {
      const msg = String(e.comment || '').trim();
      if (msg) { p.bubble = msg.slice(0, 40); p.bubbleT = 3; }
      const cmd = msg.toLowerCase().split(/\s+/)[0];
      if (cmd === '!atacar' || cmd === '!attack') cmdDash(p);
      else if (cmd === '!escudo' || cmd === '!shield') cmdShield(p);
      break;
    }
    case 'like': heal(p, (e.count || 1) * CFG.likeHeal); break;
    case 'follow': heal(p, 15); feed(`❤️ ${p.name} seguiu a live`); break;
    case 'share': p.shield = Math.max(p.shield, 3); feed(`🔁 ${p.name} compartilhou`); break;
    case 'gift': applyGift(p, e.giftName, e.diamonds || 0, e.count || 1); break;
    default: break; // join
  }
});

// ======================= LOOP =======================
let last = 0;
function frame(ts) {
  const dt = clamp((ts - last) / 1000 || 0.016, 0, 0.05); last = ts;
  update(dt); render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();
