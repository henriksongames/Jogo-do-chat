// ARENA LIVE - logica do jogo. Eventos chegam do server.js via WebSocket.
const $ = (s) => document.querySelector(s);
const cv = $('#c'), ctx = cv.getContext('2d');

// ===== CONFIGURACAO (mude aqui) =====
const CFG = {
  roundSec: 300,      // duracao da rodada (segundos)
  maxPlayers: 60,     // maximo de jogadores na tela
  hp: 100,            // vida inicial
  restart: 8,         // segundos entre rodadas
  demo: /demo=1/.test(location.search),
};

let W, H, cx, cy, R0, R;
function resize() {
  W = cv.width = innerWidth; H = cv.height = innerHeight;
  cx = W / 2; cy = H * 0.46; R0 = Math.min(W * 0.47, H * 0.36); R = R0;
}
addEventListener('resize', resize); resize();

const players = new Map(), wins = new Map(), fx = [];
let state = 'wait', timeLeft = CFG.roundSec, winner = null, restartIn = 0, leader = null;
const rnd = (a, b) => a + Math.random() * (b - a);

function loadImg(u) { const i = new Image(); i.src = u; return i; }
function feed(t) {
  const d = document.createElement('div'); d.textContent = t;
  const f = $('#feed'); f.prepend(d);
  while (f.children.length > 6) f.lastChild.remove();
  setTimeout(() => d.remove(), 9000);
}
function giftBadge(e) {
  const d = document.createElement('div'); d.className = 'gift';
  d.innerHTML = (e.giftPic ? `<img src="${e.giftPic}" alt="">` : '<i>🎁</i>') + '<span></span>';
  d.lastChild.textContent = e.name;
  const g = $('#gifts'); g.append(d);
  while (g.children.length > 6) g.firstChild.remove();
  setTimeout(() => d.remove(), 12000);
}
function spawn(p) {
  const a = rnd(0, 6.283), d = rnd(0, R * 0.75);
  p.x = cx + Math.cos(a) * d; p.y = cy + Math.sin(a) * d; p.vx = p.vy = 0;
}
function join(u) {
  if (!u || !u.id) return null;
  let p = players.get(u.id);
  if (p) { if (u.pic && !p.img) p.img = loadImg(u.pic); return p; }
  if (players.size >= CFG.maxPlayers) return null;
  p = { id: u.id, name: u.name || u.id, hp: CFG.hp, max: CFG.hp, r: 26, shield: 0, kills: 0,
        alive: true, img: u.pic ? loadImg(u.pic) : null, cd: 0, last: null, hit: 0, hue: rnd(0, 360) };
  spawn(p); players.set(u.id, p); feed(`${p.name} entrou na arena`);
  return p;
}
function nearest(p) {
  let b = null, bd = 1e9;
  for (const o of players.values()) {
    if (o === p || !o.alive) continue;
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < bd) { bd = d; b = o; }
  }
  return b;
}
function dash(p, tx, ty, f) {
  const a = Math.atan2(ty - p.y, tx - p.x);
  p.vx += Math.cos(a) * f; p.vy += Math.sin(a) * f;
}
function burst(x, y, n, c) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), s = rnd(80, 380);
    fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: rnd(0.4, 0.9), c });
  }
}
function wave(x, y, c) { fx.push({ x, y, wave: true, rr: 10, l: 0.6, c }); }
function damage(p, d, by) {
  if (!p.alive || state !== 'play') return;
  if (p.shield > 0) d *= 0.2;
  p.hp -= d; p.hit = 0.15; if (by) p.last = by;
  if (p.hp <= 0) {
    p.hp = 0; p.alive = false; burst(p.x, p.y, 30, '#ff4d6d');
    if (p.last && p.last !== p) { p.last.kills++; feed(`${p.last.name} eliminou ${p.name}`); }
    else feed(`${p.name} caiu`);
  }
}

// ===== EVENTOS DA LIVE =====
function onEvent(e) {
  const p = join({ id: e.id, name: e.name, pic: e.pic });
  if (!p || e.t === 'join') return;

  if (e.t === 'chat') {                       // comentario = investida
    if (!p.alive || p.cd > 0 || state !== 'play') return;
    p.cd = 1.2;
    const c = (e.text || '').trim().toLowerCase(), n = nearest(p);
    if (c.startsWith('!fugir') && n) dash(p, p.x * 2 - n.x, p.y * 2 - n.y, 520);
    else if (n && (c.startsWith('!atacar') || Math.random() < 0.5)) dash(p, n.x, n.y, 620);
    else dash(p, cx + rnd(-R, R), cy + rnd(-R, R), 520);
  } else if (e.t === 'like') {                // likes = cura leve
    p.hp = Math.min(p.max, p.hp + (e.count || 1) * 0.5);
  } else if (e.t === 'follow') {              // seguir = +15 de vida
    p.hp = Math.min(p.max, p.hp + 15); feed(`${p.name} seguiu e ganhou vida`);
  } else if (e.t === 'share') {               // compartilhar = escudo 4s
    p.shield = Math.max(p.shield, 4); feed(`${p.name} compartilhou: escudo!`);
  } else if (e.t === 'gift') {                // presentes
    const v = (e.diamonds || 1) * (e.count || 1);
    giftBadge({ giftPic: e.giftPic, name: e.gift || 'Presente' });
    if (!p.alive && state === 'play') { p.alive = true; p.hp = p.max * 0.5; spawn(p); feed(`${p.name} reviveu!`); }
    const rose = /rose|rosa/i.test(e.gift || '');
    p.hp = Math.min(p.max, p.hp + (rose ? 30 : 15 + v * 0.4));
    p.shield = Math.max(p.shield, Math.min(10, 2 + v / 20));
    p.max += Math.min(60, v * 0.1);
    p.r = 26 + Math.min(16, (p.max - CFG.hp) / 8);
    burst(p.x, p.y, 20, '#ffc83d');
    if (v >= 50) {                            // onda de choque
      wave(p.x, p.y, '#5cf2ff'); feed(`${p.name} lancou ONDA DE CHOQUE!`);
      for (const o of players.values()) {
        const d = Math.hypot(o.x - p.x, o.y - p.y);
        if (o === p || !o.alive || d > 320) continue;
        damage(o, 20, p); dash(o, o.x * 2 - p.x, o.y * 2 - p.y, 700);
      }
    }
    if (v >= 500) {                           // mega presente
      feed(`${p.name} DEVASTOU A ARENA!`);
      for (const o of players.values()) if (o !== p && o.alive) damage(o, o.hp * 0.4, p);
    }
  }
}

// ===== RODADAS =====
function startRound() {
  for (const p of players.values()) {
    Object.assign(p, { hp: CFG.hp, max: CFG.hp, r: 26, shield: 0, kills: 0, alive: true, last: null });
    spawn(p);
  }
  timeLeft = CFG.roundSec; winner = null; R = R0; state = 'play';
}
function endRound() {
  const alive = [...players.values()].filter((p) => p.alive).sort((a, b) => b.hp - a.hp);
  winner = alive[0] || null; state = 'over'; restartIn = CFG.restart;
  if (winner) wins.set(winner.id, (wins.get(winner.id) || 0) + 1);
}

// ===== ATUALIZACAO =====
function update(dt) {
  for (const p of players.values()) { p.cd = Math.max(0, p.cd - dt); p.shield = Math.max(0, p.shield - dt); p.hit = Math.max(0, p.hit - dt); }
  if (state === 'wait' && players.size >= 2) startRound();
  if (state === 'over' && (restartIn -= dt) <= 0) startRound();
  if (state === 'play') {
    timeLeft -= dt;
    const t = Math.max(0, timeLeft / CFG.roundSec);
    R = R0 * (t > 0.5 ? 1 : 0.4 + 1.2 * t);   // arena encolhe na 2a metade
  }
  const L = [...players.values()].filter((p) => p.alive);
  const f = Math.pow(0.15, dt);
  for (const p of L) {
    if (Math.hypot(p.vx, p.vy) < 40) { p.vx += rnd(-30, 30); p.vy += rnd(-30, 30); }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy *= f;
    const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy), lim = R - p.r;
    if (d > lim) {
      const nx = dx / d, ny = dy / d;
      p.x = cx + nx * lim; p.y = cy + ny * lim;
      const vn = p.vx * nx + p.vy * ny;
      if (vn > 0) { p.vx -= 1.8 * vn * nx; p.vy -= 1.8 * vn * ny; }
    }
  }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, m = a.r + b.r;
    if (d >= m) continue;
    const nx = dx / d, ny = dy / d, ov = (m - d) / 2;
    a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
    const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rv > 0) {
      const sa = Math.hypot(a.vx, a.vy), sb = Math.hypot(b.vx, b.vy);
      a.vx -= nx * rv * 1.2; a.vy -= ny * rv * 1.2; b.vx += nx * rv * 1.2; b.vy += ny * rv * 1.2;
      damage(a, 1 + sb * 0.03, b); damage(b, 1 + sa * 0.03, a);
      burst((a.x + b.x) / 2, (a.y + b.y) / 2, 4, '#fff');
    }
  }
  if (state === 'play' && (L.filter((p) => p.alive).length <= 1 || timeLeft <= 0)) endRound();
  leader = null;
  for (const p of players.values()) if (p.alive && (!leader || p.hp > leader.hp)) leader = p;
  for (const q of fx) { q.l -= dt; if (q.wave) q.rr += 500 * dt; else { q.x += q.vx * dt; q.y += q.vy * dt; } }
  for (let i = fx.length - 1; i >= 0; i--) if (fx[i].l <= 0) fx.splice(i, 1);
}

// ===== DESENHO =====
function drawArena() {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R0 * 1.4);
  g.addColorStop(0, '#2a1a7a'); g.addColorStop(1, '#070b1f');
  ctx.fillStyle = '#070b1f'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
  ctx.fillStyle = 'rgba(80,60,200,.25)'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(92,242,255,.12)'; ctx.lineWidth = 1;
  for (let r = 60; r < R0; r += 60) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.stroke(); }
  for (let a = 0; a < 6.283; a += 0.5236) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); ctx.stroke(); }
  ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = '#5cf2ff'; ctx.shadowColor = '#5cf2ff'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke(); ctx.shadowBlur = 0;
}
function drawPlayer(p) {
  ctx.save(); ctx.translate(p.x, p.y);
  if (p.shield > 0) {
    ctx.beginPath(); ctx.arc(0, 0, p.r + 8, 0, 6.283);
    ctx.strokeStyle = '#5cf2ff'; ctx.lineWidth = 3; ctx.shadowColor = '#5cf2ff'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0;
  }
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.283); ctx.clip();
  if (p.img && p.img.complete && p.img.naturalWidth) ctx.drawImage(p.img, -p.r, -p.r, p.r * 2, p.r * 2);
  else {
    ctx.fillStyle = `hsl(${p.hue},60%,40%)`; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((p.name[0] || '?').toUpperCase(), 0, 1);
  }
  if (p.hit > 0) { ctx.fillStyle = 'rgba(255,60,60,.5)'; ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2); }
  ctx.restore();
  const f = Math.max(0, Math.min(1, p.hp / p.max));
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.5)';
  ctx.beginPath(); ctx.arc(0, 0, p.r + 2, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = `hsl(${f * 120},90%,55%)`;
  ctx.beginPath(); ctx.arc(0, 0, p.r + 2, -1.5708, -1.5708 + 6.283 * f); ctx.stroke();
  if (p === leader && state !== 'wait') { ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('👑', 0, -p.r - 8); }
  ctx.font = 'bold 12px Rajdhani,sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 4; ctx.fillText(p.name.slice(0, 12), 0, p.r + 17);
  ctx.restore();
}
function drawFx() {
  for (const q of fx) {
    ctx.globalAlpha = Math.max(0, q.l * (q.wave ? 1.6 : 1.8)); ctx.strokeStyle = ctx.fillStyle = q.c;
    if (q.wave) { ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(q.x, q.y, q.rr, 0, 6.283); ctx.stroke(); }
    else ctx.fillRect(q.x - 2, q.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}
function updateUI() {
  const m = Math.max(0, Math.ceil(timeLeft));
  $('#timer').textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const all = [...players.values()];
  $('#alive').textContent = `${all.filter((p) => p.alive).length} vivos`;
  const top = all.sort((a, b) => (b.alive - a.alive) || (b.hp - a.hp)).slice(0, 8);
  $('#board').innerHTML = top.map((p) =>
    `<li class="${p.alive ? '' : 'dead'}"><span></span><span>${Math.ceil(p.hp)}</span></li>`).join('');
  [...$('#board').children].forEach((li, i) => { li.firstChild.textContent = `${i + 1}. ${top[i].name}${wins.get(top[i].id) ? ' 🏆' + wins.get(top[i].id) : ''}`; });
  $('#banner').textContent = state === 'wait' ? 'Comente para entrar na arena!'
    : state === 'over' ? (winner ? `👑 ${winner.name} venceu!` : 'Ninguem sobreviveu') : '';
}

let last = performance.now(), ui = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  update(dt); drawArena();
  for (const p of players.values()) if (!p.alive) { ctx.globalAlpha = 0.2; drawPlayer(p); ctx.globalAlpha = 1; }
  for (const p of players.values()) if (p.alive) drawPlayer(p);
  drawFx();
  if ((ui -= dt) <= 0) { ui = 0.25; updateUI(); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ===== CONEXAO / DEMO =====
function connect() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onmessage = (m) => { try { onEvent(JSON.parse(m.data)); } catch (_) {} };
  ws.onclose = () => setTimeout(connect, 2000);
}
if (CFG.demo) {
  const N = 24, nm = (i) => 'Viewer' + i;
  for (let i = 1; i <= N; i++) join({ id: 'bot' + i, name: nm(i) });
  setInterval(() => {
    const i = Math.ceil(rnd(0, N)), id = 'bot' + i, r = Math.random();
    onEvent(r < 0.85 ? { t: 'chat', id, name: nm(i), text: 'oi' }
      : r < 0.96 ? { t: 'like', id, name: nm(i), count: 5 }
      : { t: 'gift', id, name: nm(i), gift: Math.random() < 0.5 ? 'Rose' : 'Galaxy', diamonds: Math.random() < 0.5 ? 1 : 200, count: 1 });
  }, 150);
} else connect();
