
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.EVENT_TOKEN || "";

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/event", (req, res) => {
  if (TOKEN && req.get("x-event-token") !== TOKEN) {
    return res.status(401).json({ error: "Token inválido" });
  }

  const b = req.body || {};

  const event = {
    type: ["gift", "like", "join", "follow"].includes(b.type)
      ? b.type : "gift",
    username: String(b.username || "Visitante").slice(0, 35),
    giftName: String(b.giftName || b.gift || "").slice(0, 50),
    coins: Math.max(0, Number(b.coins) || 1),
    count: Math.max(1, Number(b.count) || 1),
    avatar: String(b.avatar || "").slice(0, 500),
    at: Date.now()
  };

  io.emit("live-event", event);
  res.json({ ok: true });
});

io.on("connection", socket => {
  socket.emit("connected", true);
});

server.listen(PORT, () => {
  console.log("Arena Live 3.0 rodando na porta " + PORT);
});
