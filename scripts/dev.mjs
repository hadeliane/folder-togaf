import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { createHandler } from "../email-service/handler.js";
import { build, output, config } from "./build.mjs";

await build();
const port = Number(process.env.PORT || 3001);
const handler = createHandler({
  allowedOrigins: [`http://localhost:${port}`, `http://127.0.0.1:${port}`],
  notify: async () => "local-simulation-no-email"
});
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
export const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://localhost:${port}`);
    if (url.pathname === `/api/${config.enrollmentEndpoint}` && request.method === "POST") {
      let body = "";
      for await (const chunk of request) { body += chunk; if (body.length > 10000) { response.writeHead(413); return response.end(); } }
      const result = await handler(new Request(url, { method: "POST", headers: { origin: request.headers.origin || "", "content-type": "application/json" }, body }));
      response.writeHead(result.status, Object.fromEntries(result.headers));
      return response.end(await result.text());
    }
    if (request.method !== "GET" && request.method !== "HEAD") { response.writeHead(405); return response.end(); }
    let file = resolve(output, "." + decodeURIComponent(url.pathname));
    if (file !== output && !file.startsWith(output + sep)) { response.writeHead(403); return response.end(); }
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith("/")) { response.writeHead(308, { location: url.pathname + "/" + url.search }); return response.end(); }
      file = resolve(file, "index.html");
    }
    let content = await readFile(file);
    if (extname(file) === ".html") content = Buffer.from(content.toString().replace("</head>", '<style>.dev-notice{padding:8px 16px;background:#fff2cc;color:#493800;text-align:center;position:relative;z-index:100}</style></head>').replace(/(<body[^>]*>)/, '$1<div class="dev-notice">Prévia local: inscrições simuladas, sem e-mail real. Reinicie o servidor após editar arquivos.</div>'));
    response.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    response.end(request.method === "HEAD" ? undefined : content);
  } catch { response.writeHead(404); response.end("Arquivo não encontrado."); }
}).listen(port, "127.0.0.1", () => console.log(`Prévia: http://127.0.0.1:${port}/ — sem armazenamento ou e-mails reais.`));
