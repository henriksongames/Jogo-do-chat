const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const EVENT_TOKEN = process.env.EVENT_TOKEN || "";

app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("/api/status", (_req, res) => res.json({ ok: true, clients: io.engine.clientsCount }));

// Conector de LIVE: POST /api/event {type, username, giftName, coins, count}
app.post("/api/event", (req, res) => {
  if (EVENT_TOKEN && req.get("x-event-token") !== EVENT_TOKEN)
    return res.status(401).json({ ok:false, error:"Token inválido" });
  const b = req.body || {};
  const event = {
    type: ["gift","like","join","follow","share"].includes(b.type) ? b.type : "gift",
    username: String(b.username || "Visitante").slice(0,32),
    giftName: String(b.giftName || b.gift || "Presente").slice(0,40),
    coins: Math.max(0, Math.min(100000, Number(b.coins) || 1)),
    count: Math.max(1, Math.min(999, Number(b.count) || 1)),
    at: Date.now()
  };
  io.emit("live-event", event);
  res.json({ ok:true, event });
});

io.on("connection", socket => socket.emit("connected", {ok:true}));
server.listen(PORT, () => console.log(`Arena Live Survival na porta ${PORT}`));
