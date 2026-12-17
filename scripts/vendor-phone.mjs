import { cp, mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

// Commit these assets so the static site does not depend on a third-party CDN.
const source = resolve("node_modules/intl-tel-input");
const target = resolve("public/vendor/intl-tel-input");
for (const file of ["css/intlTelInput.css", "img/flags.webp", "img/flags@2x.webp", "js/intlTelInput.mjs", "js/utils.js", "js/locale/pt.js"]) {
  const destination = resolve(target, file);
  await mkdir(resolve(destination, ".."), { recursive: true });
  await cp(resolve(source, "dist", file), destination);
}
await cp(resolve(source, "LICENSE"), resolve(target, "LICENSE"));
console.log(`intl-tel-input ${JSON.parse(await readFile(resolve(source, "package.json"), "utf8")).version}: arquivos locais atualizados.`);
