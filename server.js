const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const root = __dirname;
const port = Number(process.env.PORT || 8787);
const rooms = new Map();
const roomMaxAgeMs = 1000 * 60 * 60 * 6;

function json(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        resolve({});
      }
    });
  });
}

function makeRoomId() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function makePlayerId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function publicIps() {
  const ips = [];
  for (const nets of Object.values(os.networkInterfaces())) {
    for (const net of nets || []) {
      if (net.family === "IPv4" && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

function getRoom(roomId) {
  const room = rooms.get(roomId);
  if (!room) return null;
  room.lastSeen = Date.now();
  return room;
}

function roomView(room) {
  return {
    id: room.id,
    players: room.players,
    events: room.events,
    nextSeq: room.nextSeq
  };
}

function sendStatic(req, res) {
  const url = new URL(req.url, "http://127.0.0.1");
  let filePath = decodeURIComponent(url.pathname);
  if (filePath === "/") filePath = "/index.html";
  const resolved = path.resolve(root, "." + filePath);

  if (!resolved.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(resolved, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const types = {
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".webmanifest": "application/manifest+json; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".mp3": "audio/mpeg"
    };
    const staticAssetExts = new Set([".png", ".jpg", ".jpeg", ".svg", ".mp3"]);
    const cacheControl = staticAssetExts.has(ext)
      ? "public, max-age=604800"
      : "no-cache";

    res.writeHead(200, {
      "Content-Type": types[ext] || "application/octet-stream",
      "Cache-Control": cacheControl
    });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const parts = url.pathname.split("/").filter(Boolean);

  if (req.method === "GET" && url.pathname === "/index.html") {
    res.writeHead(302, { Location: "/" + url.search });
    res.end();
    return;
  }

  if (url.pathname === "/api/info") {
    json(res, 200, { port, ips: publicIps() });
    return;
  }

  if (url.pathname === "/healthz") {
    json(res, 200, { ok: true, rooms: rooms.size });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/rooms") {
    const id = makeRoomId();
    const playerId = makePlayerId();
    const room = {
      id,
      players: {
        host: { id: playerId, profile: null },
        guest: null
      },
      events: [],
      nextSeq: 1,
      lastSeen: Date.now()
    };
    rooms.set(id, room);
    json(res, 200, { roomId: id, playerId, role: "host", room: roomView(room) });
    return;
  }

  if (parts[0] === "api" && parts[1] === "rooms" && parts[2]) {
    const room = getRoom(parts[2]);
    if (!room) {
      json(res, 404, { error: "room_not_found" });
      return;
    }

    if (req.method === "POST" && parts[3] === "join") {
      const body = await readBody(req);
      let role = "guest";
      let playerId = body.playerId || makePlayerId();

      if (room.players.host && room.players.host.id === playerId) role = "host";
      else if (room.players.guest && room.players.guest.id === playerId) role = "guest";
      else if (!room.players.guest) room.players.guest = { id: playerId, profile: null };
      else {
        json(res, 409, { error: "room_full" });
        return;
      }

      json(res, 200, { roomId: room.id, playerId, role, room: roomView(room) });
      return;
    }

    if (req.method === "POST" && parts[3] === "profile") {
      const body = await readBody(req);
      const role = room.players.host && room.players.host.id === body.playerId ? "host" : "guest";
      if (!room.players[role] || room.players[role].id !== body.playerId) {
        json(res, 403, { error: "bad_player" });
        return;
      }
      room.players[role].profile = body.profile || null;
      room.events.push({ seq: room.nextSeq++, playerId: body.playerId, type: "profile", payload: room.players[role].profile });
      room.events = room.events.slice(-120);
      json(res, 200, { ok: true, room: roomView(room) });
      return;
    }

    if (req.method === "GET" && parts[3] === "state") {
      const since = Number(url.searchParams.get("since") || 0);
      json(res, 200, {
        room: roomView(room),
        events: room.events.filter((event) => event.seq > since)
      });
      return;
    }

    if (req.method === "POST" && parts[3] === "events") {
      const body = await readBody(req);
      const event = {
        seq: room.nextSeq++,
        playerId: body.playerId,
        type: body.type,
        payload: body.payload || {},
        at: Date.now()
      };
      room.events.push(event);
      room.events = room.events.slice(-120);
      json(res, 200, { ok: true, event });
      return;
    }
  }

  sendStatic(req, res);
});

setInterval(() => {
  const now = Date.now();
  for (const [id, room] of rooms) {
    if (now - room.lastSeen > roomMaxAgeMs) rooms.delete(id);
  }
}, 1000 * 60 * 15);

server.listen(port, "0.0.0.0", () => {
  console.log(`Card Wars server: http://127.0.0.1:${port}`);
  for (const ip of publicIps()) {
    console.log(`Same Wi-Fi link: http://${ip}:${port}`);
  }
});
