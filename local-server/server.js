// Cineroom — Local Media Server
// Roda na SUA máquina. Serve vídeos MP4 de ./videos via streaming HTTP com Range.
// Uso: cd local-server && npm install && npm start

import express from "express";
import cors from "cors";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIDEOS_DIR = path.join(__dirname, "videos");
const PORT = process.env.PORT || 4000;

if (!fs.existsSync(VIDEOS_DIR)) fs.mkdirSync(VIDEOS_DIR, { recursive: true });

const app = express();
app.use(cors()); // libera para qualquer origem (necessário para tocar no app Lovable)
app.use(express.json());

// Health
app.get("/", (_req, res) => {
  res.json({ ok: true, message: "Cineroom local media server", videos: `${PORT}/videos` });
});

// Listar vídeos
app.get("/videos", (_req, res) => {
  const files = fs.readdirSync(VIDEOS_DIR)
    .filter((f) => /\.(mp4|webm|mov|mkv)$/i.test(f))
    .map((name) => {
      const stat = fs.statSync(path.join(VIDEOS_DIR, name));
      return { name, size: stat.size, url: `/stream/${encodeURIComponent(name)}` };
    });
  res.json(files);
});

// Upload (multipart/form-data, field "video")
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, VIDEOS_DIR),
    filename: (_req, file, cb) => cb(null, file.originalname),
  }),
  limits: { fileSize: 5 * 1024 * 1024 * 1024 }, // 5 GB
});
app.post("/upload", upload.single("video"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "no file" });
  res.json({ name: req.file.originalname, url: `/stream/${encodeURIComponent(req.file.originalname)}` });
});

// Deletar
app.delete("/videos/:name", (req, res) => {
  const safe = path.basename(req.params.name);
  const p = path.join(VIDEOS_DIR, safe);
  if (!fs.existsSync(p)) return res.status(404).json({ error: "not found" });
  fs.unlinkSync(p);
  res.json({ ok: true });
});

// Streaming com suporte a HTTP Range (essencial para <video> e seek)
app.get("/stream/:name", (req, res) => {
  const safe = path.basename(req.params.name);
  const filePath = path.join(VIDEOS_DIR, safe);
  if (!fs.existsSync(filePath)) return res.status(404).send("not found");

  const stat = fs.statSync(filePath);
  const size = stat.size;
  const range = req.headers.range;
  const ext = path.extname(safe).toLowerCase();
  const mime = ext === ".webm" ? "video/webm" : ext === ".mkv" ? "video/x-matroska" : "video/mp4";

  if (!range) {
    res.writeHead(200, { "Content-Length": size, "Content-Type": mime, "Accept-Ranges": "bytes" });
    return fs.createReadStream(filePath).pipe(res);
  }
  const parts = range.replace(/bytes=/, "").split("-");
  const start = parseInt(parts[0], 10);
  const end = parts[1] ? parseInt(parts[1], 10) : size - 1;
  const chunkSize = end - start + 1;
  res.writeHead(206, {
    "Content-Range": `bytes ${start}-${end}/${size}`,
    "Accept-Ranges": "bytes",
    "Content-Length": chunkSize,
    "Content-Type": mime,
  });
  fs.createReadStream(filePath, { start, end }).pipe(res);
});

app.listen(PORT, () => {
  console.log(`\n🎬 Cineroom local media server`);
  console.log(`   Rodando em http://localhost:${PORT}`);
  console.log(`   Pasta de vídeos: ${VIDEOS_DIR}`);
  console.log(`\n   Para expor publicamente (para usar no app Lovable):`);
  console.log(`   $ ngrok http ${PORT}`);
  console.log(`\n   Endpoints:`);
  console.log(`   GET  /videos              → lista vídeos`);
  console.log(`   POST /upload              → upload (campo 'video')`);
  console.log(`   GET  /stream/<arquivo>    → stream com Range\n`);
});
