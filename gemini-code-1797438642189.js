const socket = io();
const canvas = document.getElementById('arena');
const ctx = canvas.getContext('2d');
const leaderboardEl = document.getElementById('leaderboard');
const timerEl = document.getElementById('timer');

function resize() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
}
window.addEventListener('resize', resize);
resize();

const players = new Map();
let timeLeft = 600; // 10 minutos por rodada

setInterval(() => {
  if (timeLeft > 0) timeLeft--;
  else {
    players.clear();
    timeLeft = 600;
  }
  const min = String(Math.floor(timeLeft / 60)).padStart(2, '0');
  const sec = String(timeLeft % 60).padStart(2, '0');
  timerEl.textContent = `${min}:${sec}`;
}, 1000);

function getOrCreatePlayer(data) {
  if (players.has(data.id)) return players.get(data.id);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = data.avatar || 'https://via.placeholder.com/100';

  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.random() * 80;

  const player = {
    id: data.id,
    nickname: data.nickname || data.id,
    img,
    x: centerX + Math.cos(angle) * dist,
    y: centerY + Math.sin(angle) * dist,
    vx: (Math.random() - 0.5) * 5,
    vy: (Math.random() - 0.5) * 5,
    radius: 22,
    hp: 100,
    score: 10,
    shieldUntil: 0
  };

  players.set(data.id, player);
  return player;
}

// Eventos vindos do TikTok via Socket.IO
socket.on('player_join', data => {
  const p = getOrCreatePlayer(data);
  p.score += 5;
});

socket.on('player_boost', data => {
  const p = getOrCreatePlayer(data);
  p.hp = Math.min(500, p.hp + 10);
  p.score += 10;
  p.vx *= 1.2;
  p.vy *= 1.2;
});

socket.on('player_gift', data => {
  const p = getOrCreatePlayer(data);
  const power = Math.max(1, data.diamonds || 1);

  p.radius = Math.min(65, p.radius + Math.min(15, power * 0.5));
  p.hp += power * 50;
  p.score += power * 100;
  p.shieldUntil = Date.now() + 4000;

  // Onda de choque que empurra adversários próximos
  players.forEach(other => {
    if (other.id === p.id) return;
    const dx = other.x - p.x;
    const dy = other.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < 220) {
      const force = Math.min(18, 6 + power * 0.3);
      other.vx += (dx / dist) * force;
      other.vy += (dy / dist) * force;
      other.hp -= power * 15;
    }
  });
});

function updateLeaderboard() {
  const top = [...players.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  leaderboardEl.innerHTML = top
    .map((p, idx) => `<div class="rank-card">#${idx + 1} ${p.nickname} (${Math.floor(p.hp)} HP)</div>`)
    .join('');
}
setInterval(updateLeaderboard, 1000);

function loop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const arenaRadius = Math.min(canvas.width, canvas.height) * 0.44;

  // Desenha o ringue circular neon
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, arenaRadius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(25, 40, 120, 0.35)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#70a5ff';
  ctx.shadowColor = '#4e6bff';
  ctx.shadowBlur = 20;
  ctx.stroke();
  ctx.restore();

  const list = [...players.values()];
  const leader = list.reduce((best, cur) => (!best || cur.score > best.score ? cur : best), null);

  // Atualiza posição e colisões
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.992;
    p.vy *= 0.992;

    // Mantém movimento mínimo
    if (Math.hypot(p.vx, p.vy) < 1.2) {
      p.vx += (Math.random() - 0.5) * 0.8;
      p.vy += (Math.random() - 0.5) * 0.8;
    }

    // Colisão com a borda da arena
    const dx = p.x - cx;
    const dy = p.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist + p.radius > arenaRadius) {
      const nx = dx / dist;
      const ny = dy / dist;
      p.x = cx + nx * (arenaRadius - p.radius);
      p.y = cy + ny * (arenaRadius - p.radius);
      const dot = p.vx * nx + p.vy * ny;
      p.vx -= 2 * dot * nx;
      p.vy -= 2 * dot * ny;
    }

    // Colisão entre avatares
    for (let j = i + 1; j < list.length; j++) {
      const o = list[j];
      const ddx = o.x - p.x;
      const ddy = o.y - p.y;
      const d = Math.hypot(ddx, ddy);
      const minDist = p.radius + o.radius;
      if (d > 0 && d < minDist) {
        const nx = ddx / d;
        const ny = ddy / d;
        const overlap = (minDist - d) / 2;
        p.x -= nx * overlap;
        p.y -= ny * overlap;
        o.x += nx * overlap;
        o.y += ny * overlap;

        const tempVx = p.vx;
        const tempVy = p.vy;
        p.vx = o.vx;
        p.vy = o.vy;
        o.vx = tempVx;
        o.vy = tempVy;
      }
    }

    // Desenha avatar circular
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(p.img, p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
    ctx.restore();

    // Borda dourada / escudo ativo
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.lineWidth = Date.now() < p.shieldUntil ? 5 : 3;
    ctx.strokeStyle = Date.now() < p.shieldUntil ? '#00ffcc' : '#ffcf40';
    ctx.stroke();

    // Coroa no líder
    if (leader && leader.id === p.id) {
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👑', p.x, p.y - p.radius - 6);
    }
  }

  // Remove eliminados
  players.forEach((p, id) => {
    if (p.hp <= 0) players.delete(id);
  });

  requestAnimationFrame(loop);
}

loop();