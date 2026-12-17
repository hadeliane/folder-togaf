import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const config = JSON.parse(await readFile(resolve(root, "site.config.json"), "utf8"));
export const output = resolve(root, "dist");
const escapeAttribute = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

export async function build() {
  for (const key of ["siteUrl", "apiBaseUrl"]) {
    if (key === "apiBaseUrl" && !config[key]) continue;
    const url = new URL(config[key]);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error(`${key} deve ser uma URL HTTPS pública, sem credenciais ou parâmetros.`);
  }
  if (!/^[a-z0-9-]+$/.test(config.enrollmentEndpoint)) throw new Error("Endpoint inválido.");
  if (output !== resolve(root, "dist")) throw new Error("Destino de build inválido.");
  await mkdir(output, { recursive: true });
  // Keep the output directory itself: Windows/Dropbox may keep a handle on it.
  for (const entry of await readdir(output)) {
    const generated = resolve(output, entry);
    if (!generated.startsWith(output + sep)) throw new Error("Destino de limpeza inválido.");
    await rm(generated, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  await cp(resolve(root, "public"), output, { recursive: true });
  for (const page of ["folder-curso-togaf", "inscricao-curso-togaf"]) {
    const file = resolve(output, page, "index.html");
    let html = await readFile(file, "utf8");
    html = html.replace(/(<meta name="api-base-url" content=")[^"]*/, `$1${escapeAttribute(config.apiBaseUrl)}`);
    html = html.replace(/(<meta name="enrollment-endpoint" content=")[^"]*/, `$1${config.enrollmentEndpoint}`);
    const pageUrl = `${config.siteUrl.replace(/\/$/, "")}/${page}/`;
    html = html.replace(/\s*<meta property="og:(?:url|image)"[^>]*>/g, "");
    html = html.replace("</head>", `  <link rel="canonical" href="${escapeAttribute(pageUrl)}">\n  <meta property="og:url" content="${escapeAttribute(pageUrl)}">\n  <meta property="og:image" content="${escapeAttribute(config.siteUrl.replace(/\/$/, ""))}/assets/email/logo-se7ti.png">\n</head>`);
    await writeFile(file, html);
  }
  await writeFile(resolve(output, "CNAME"), `${new URL(config.siteUrl).hostname}\n`);
  await checkLinks(output);
  console.log("Build validado em dist/. Apenas esta pasta é publicada.");
  if (!config.apiBaseUrl) console.log("Envio real pendente: configure apiBaseUrl após publicar o serviço de e-mail.");
}

async function checkLinks(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = resolve(directory, entry.name);
    if (entry.isDirectory()) { await checkLinks(file); continue; }
    if (!/\.(html|css)$/.test(file)) continue;
    const content = await readFile(file, "utf8");
    for (const match of content.matchAll(/(?:src|href)=["']([^"']+)["']|url\(["']?([^)'"\s]+)["']?\)/g)) {
      const reference = match[1] || match[2];
      if (/^(?:[a-z]+:|\/\/|#)/i.test(reference)) continue;
      const target = resolve(dirname(file), reference.split(/[?#]/)[0]);
      if (!target.startsWith(output + sep)) throw new Error(`Link fora do site: ${reference}`);
      try { await import("node:fs/promises").then(fs => fs.access(target)); }
      catch { throw new Error(`Arquivo ausente: ${reference} em ${file}`); }
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();
