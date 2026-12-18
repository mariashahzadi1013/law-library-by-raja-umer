/**
 * Law Library by Raja Umer — local server (zero dependencies, node:http only).
 *
 * Serves the built frontend from dist/ when it exists (after `npm run build`),
 * otherwise serves directly from public/ + src/ so `npm start` also works
 * before building. Routes POST /api/chat to api/chat.js, exactly like the
 * Vercel deployment. Reads .env (simple KEY=VALUE lines) if present;
 * real environment variables win.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import chatHandler from "./api/chat.js";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = process.env.PORT || 3000;

// Minimal .env loader (no dependency). Copy .env.example to .env to use it.
if (existsSync(join(root, ".env"))) {
  for (const line of readFileSync(join(root, ".env"), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

// URL path -> file on disk, used before `npm run build` has created dist/.
const SOURCE_FILES = {
  "index.html": join(root, "public", "index.html"),
  "favicon.ico": join(root, "public", "favicon.ico"),
  "favicon.svg": join(root, "public", "favicon.svg"),
  "app.js": join(root, "src", "app.js"),
  "styles.css": join(root, "src", "styles.css"),
};

function shimRes(res) {
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(obj));
    return res;
  };
  return res;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);

    if (url.pathname === "/api/chat") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      try { req.body = raw ? JSON.parse(raw) : {}; }
      catch { return shimRes(res).status(400).json({ error: "Invalid JSON body." }); }
      return chatHandler(req, shimRes(res));
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain", Allow: "GET, HEAD" });
      return res.end("Method not allowed");
    }
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { rel = url.pathname; }
    rel = rel === "/" ? "index.html" : rel.replace(/^\/+/, "");
    const isDotfile = rel.split("/").some((part) => part.startsWith("."));
    if (rel.startsWith("api/") || isDotfile) {
      res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found");
    }

    // Prefer the built output in dist/; fall back to the source layout.
    const distDir = join(root, "dist");
    let filePath;
    if (existsSync(join(distDir, "index.html"))) {
      filePath = normalize(join(distDir, rel));
      const insideDist = filePath === distDir || filePath.startsWith(distDir + sep);
      if (!insideDist) {
        res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found");
      }
    } else if (Object.hasOwn(SOURCE_FILES, rel)) {
      filePath = SOURCE_FILES[rel];
    } else {
      res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found");
    }

    const data = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Content-Length": data.length,
    });
    res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  }
});

server.listen(port, () => {
  const live = process.env.OPENAI_API_KEY ? "OpenAI" : process.env.GEMINI_API_KEY ? "Gemini" : "demo/offline (no API key set)";
  console.log(`⚖️  Law Library by Raja Umer running at http://localhost:${port}  —  AI chat: ${live}`);
});
