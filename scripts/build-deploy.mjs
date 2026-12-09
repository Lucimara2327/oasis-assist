// Gera dist/worker.js (o que vai para o Cloudflare): API + página minificada embutida.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import * as esbuild from "esbuild";
const root = new URL("..", import.meta.url).pathname;
let html = readFileSync(root + "public/index.html", "utf8");
const js = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>"));
const css = html.slice(html.indexOf("<style>") + 7, html.indexOf("</style>"));
const mj = (await esbuild.transform(js, { minify: true, loader: "js", target: "es2018", legalComments: "none" })).code.trim();
const mc = (await esbuild.transform(css, { minify: true, loader: "css" })).code.trim();
if (mj.includes("</script")) throw new Error("script minificado contém </script");
html = html.replace(js, () => "\n" + mj + "\n").replace(css, () => mc);
// versão do app: o app aberto no celular compara com /version e avisa quando há uma nova
const ver = createHash("sha256").update(html).digest("hex").slice(0, 12);
if (html.split("__APPVER__").length !== 2) throw new Error("marcador __APPVER__ deve aparecer 1 vez na página");
html = html.replace("__APPVER__", ver);
let w = readFileSync(root + "src/worker.js", "utf8");
if (w.split('const APP_VER = "__APPVER__";').length !== 2) throw new Error("APP_VER não encontrado no worker");
w = w.replace('const APP_VER = "__APPVER__";', () => 'const APP_VER = "' + ver + '";');
const from = 'import APP_HTML from "../public/index.html";\nasync function getHtml() { return APP_HTML; } // BUILD:HTML';
if (!w.includes(from)) throw new Error("marcador BUILD:HTML não encontrado");
w = w.replace(from, () => "const APP_HTML = " + JSON.stringify(html) + ";\nasync function getHtml() { return APP_HTML; }");
mkdirSync(root + "dist", { recursive: true });
writeFileSync(root + "dist/worker.js", w);
const gz = gzipSync(Buffer.from(w), { level: 9 }).toString("base64");
writeFileSync(root + "dist/payload.b64", gz);
console.log("dist/worker.js", w.length, "bytes | payload gzip+base64", gz.length, "| sha256", createHash("sha256").update(w).digest("hex"));
