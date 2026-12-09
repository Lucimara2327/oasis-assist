// Oásis Assist — Worker (API + app)
// Banco: D1 (binding DB). Segredo: SETUP_CODE (só para criar a primeira conta de dono).
import APP_HTML from "../public/index.html";
async function getHtml() { return APP_HTML; } // BUILD:HTML

const SESSION_DAYS = 30;
const PBKDF2_ITER = 100000; // máximo aceito pelo Workers
const MAX_BODY = 300 * 1024;

const SEC_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(self), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Cross-Origin-Opener-Policy": "same-origin",
};
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

class HttpError extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SEC_HEADERS, ...headers } });
}

// ---------- utilidades de criptografia ----------
const enc = new TextEncoder();
function b64u(buf) { let s = ""; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function rand(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return b; }
async function sha256(s) { return b64u(await crypto.subtle.digest("SHA-256", enc.encode(s))); }
async function pbkdf2(pass, saltB64) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const salt = Uint8Array.from(atob(saltB64.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - saltB64.length % 4) % 4)), c => c.charCodeAt(0));
  return b64u(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITER }, key, 256));
}
function safeEq(a, b) { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

// ---------- validação ----------
function str(v, max, required, label) {
  if (v === undefined || v === null) v = "";
  if (typeof v !== "string") v = String(v);
  v = v.trim();
  if (required && !v) throw new HttpError(400, `Campo obrigatório: ${label}`);
  if (v.length > max) throw new HttpError(400, `${label}: texto muito longo (máx. ${max})`);
  return v;
}
function email(v) { v = str(v, 200, true, "e-mail").toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new HttpError(400, "E-mail inválido"); return v; }
function password(v) { if (typeof v !== "string" || v.length < 8) throw new HttpError(400, "A senha precisa ter pelo menos 8 caracteres"); if (v.length > 200) throw new HttpError(400, "Senha muito longa"); return v; }
function uuid(v) { if (typeof v !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) throw new HttpError(400, "Identificador inválido"); return v.toLowerCase(); }
function int(v, label) { const n = Number(v); if (!Number.isInteger(n) || n < 0) throw new HttpError(400, `${label} inválido`); return n; }
function num(v, label) { const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > 1e9) throw new HttpError(400, `${label} inválido`); return Math.round(n * 100) / 100; }
const digits = s => (s || "").replace(/\D/g, "");

async function body(req) {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_BODY) throw new HttpError(413, "Dados muito grandes");
  const t = await req.text();
  if (t.length > MAX_BODY) throw new HttpError(413, "Dados muito grandes");
  if (!t) return {};
  try { const o = JSON.parse(t); if (!o || typeof o !== "object" || Array.isArray(o)) throw 0; return o; } catch { throw new HttpError(400, "JSON inválido"); }
}

// ---------- sessão ----------
function cookieOf(req, name) { const c = req.headers.get("cookie") || ""; const m = c.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)")); return m ? m[1] : null; }
function sessionCookie(token, maxAge) { return `oa_s=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`; }

async function currentUser(req, env) {
  const t = cookieOf(req, "oa_s");
  if (!t || t.length > 100) return null;
  const h = await sha256(t);
  const row = await env.DB.prepare("SELECT u.id,u.email,u.name,u.role,u.active,s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?").bind(h).first();
  if (!row || !row.active || row.expires_at < Date.now()) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role, tokenHash: h };
}
async function createSession(env, userId) {
  const token = b64u(rand(32)), now = Date.now();
  await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)").bind(await sha256(token), userId, now, now + SESSION_DAYS * 864e5).run();
  return token;
}
function requireUser(u) { if (!u) throw new HttpError(401, "Faça login para continuar"); return u; }
function requireOwner(u) { requireUser(u); if (u.role !== "owner") throw new HttpError(403, "Somente administradores podem fazer isso"); return u; }

// ---------- limite de tentativas (login, cadastro) ----------
async function rateLimit(env, key, max, windowMs) {
  const now = Date.now();
  const r = await env.DB.prepare("SELECT n,window_start FROM login_attempts WHERE k=?").bind(key).first();
  if (r && now - r.window_start < windowMs && r.n >= max) throw new HttpError(429, "Muitas tentativas. Aguarde alguns minutos e tente de novo.");
  if (!r || now - r.window_start >= windowMs) await env.DB.prepare("INSERT INTO login_attempts(k,n,window_start) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=1,window_start=excluded.window_start").bind(key, now).run();
  else await env.DB.prepare("UPDATE login_attempts SET n=n+1 WHERE k=?").bind(key).run();
}
async function clearLimit(env, key) { await env.DB.prepare("DELETE FROM login_attempts WHERE k=?").bind(key).run(); }

// ---------- registros ----------
const CLIENT_FIELDS = { name: [200, true, "nome"], phone: [40], whatsapp: [40], email: [200], doc: [30], address: [300], district: [120], city: [120], cep: [20], notes: [2000], first_contact: [10] };
function cleanClient(b) {
  const o = {};
  for (const [k, [max, req, label]] of Object.entries(CLIENT_FIELDS)) o[k] = str(b[k], max, !!req, label || k);
  if (o.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) throw new HttpError(400, "E-mail do cliente inválido");
  if (o.first_contact && !/^\d{4}-\d{2}-\d{2}$/.test(o.first_contact)) throw new HttpError(400, "Data do primeiro contato inválida");
  o.phone_digits = digits(o.phone) || digits(o.whatsapp);
  return o;
}
const QUOTE_STATUS = ["rascunho", "enviado", "aprovado", "recusado", "cancelado"];
function cleanQuote(b) {
  const status = str(b.status || "rascunho", 20, true, "status");
  if (!QUOTE_STATUS.includes(status)) throw new HttpError(400, "Status inválido");
  if (!b.data || typeof b.data !== "object") throw new HttpError(400, "Dados do orçamento ausentes");
  const data = JSON.stringify(b.data);
  if (data.length > 200 * 1024) throw new HttpError(413, "Orçamento muito grande");
  return {
    client_id: b.client_id ? uuid(b.client_id) : null,
    client_name: str(b.client_name, 200, false, "cliente"),
    phone: str(b.phone, 40, false, "telefone"),
    status, data,
    total: num(b.total || 0, "total"),
    cost_total: num(b.cost_total || 0, "custo"),
    text: str(b.text, 20000, false, "texto"),
  };
}

const EVENT_KINDS = ["medicao", "instalacao", "entrega", "manutencao", "visita", "outro"];
const EVENT_STATUS = ["agendado", "confirmado", "concluido", "cancelado"];
function cleanEvent(b) {
  const kind = str(b.kind || "outro", 20, true, "tipo");
  if (!EVENT_KINDS.includes(kind)) throw new HttpError(400, "Tipo de compromisso inválido");
  const status = str(b.status || "agendado", 20, true, "situação");
  if (!EVENT_STATUS.includes(status)) throw new HttpError(400, "Situação inválida");
  const date = str(b.date, 10, true, "data");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date + "T00:00:00Z"))) throw new HttpError(400, "Data inválida");
  const time = str(b.time, 5, false, "hora");
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, "Hora inválida");
  return {
    kind, status, date, time,
    title: str(b.title, 200, false, "título"),
    client_id: b.client_id ? uuid(b.client_id) : null,
    quote_id: b.quote_id ? uuid(b.quote_id) : null,
    client_name: str(b.client_name, 200, false, "cliente"),
    phone: str(b.phone, 40, false, "telefone"),
    address: str(b.address, 300, false, "endereço"),
    assigned_to: str(b.assigned_to, 64, false, "responsável"),
    notes: str(b.notes, 2000, false, "observações"),
  };
}

// ---------- IA (Cloudflare Workers AI) ----------
// Prompt da IA que "traduz" a mensagem do cliente para linhas que a calculadora entende.
// A IA NÃO calcula preço: quem calcula é sempre a calculadora (tabela oficial).
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const BUILTIN_CATALOG = [["box_abrir", "Box de abrir"], ["box_canto", "Box de canto"], ["box_camarao", "Box camarão"], ["porta_pivot", "Porta pivotante"], ["janela_maxim", "Janela maxim-ar"], ["guarda_corpo", "Guarda-corpo"], ["sacada", "Fechamento de sacada"], ["divisoria", "Divisória de vidro"], ["fachada", "Fachada / pele de vidro"], ["tampo", "Tampo de vidro"], ["vitrine", "Vitrine"], ["ferragens", "Troca de ferragens"], ["conserto", "Manutenção / conserto"]];
const BUILTIN_IDS = BUILTIN_CATALOG.map(x => x[0]);

function aiSystemPrompt(extra, hidden) {
  const h = new Set(hidden || []);
  const one = s => String(s || "").replace(/[\u0000-\u001f"`{}<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  const team = (extra || []).map(x => typeof x === "string" ? { nome: x, kw: [] } : x).filter(x => one(x.nome));
  const cat = BUILTIN_CATALOG.filter(x => !h.has(x[0])).map(x => "- " + x[1]).join("\n") + (team.length ? `

SERVIÇOS DA PRÓPRIA LOJA (têm PRIORIDADE sobre os itens acima: se o pedido combina com um destes, escreva exatamente este nome — mesmo que também pareça "Manutenção / conserto" ou "Troca de ferragens"):
` + team.map(x => { const k = (x.kw || []).slice(1).map(one).filter(Boolean).slice(0, 6); return "- " + one(x.nome) + (k.length ? "   (o cliente pode dizer: " + k.join("; ") + ")" : ""); }).join("\n") : "");
  return `Você trabalha numa vidraçaria (Oásis Vidros, Bahia). Sua tarefa: ler a mensagem de um cliente (WhatsApp, informal, com erros) e reescrever CADA pedido como UMA linha num formato padrão. Você NÃO calcula preços.

FORMATO DE CADA LINHA (use só estas palavras; medidas sempre em METROS com vírgula, largura x altura):
- Box 1,60 x 1,90                       (box de banheiro comum, frontal de correr; cor só se o cliente disser: fumê ou verde)
- Porta de abrir 0,80 x 2,10 1 folha    (ou 2 folhas; acrescente: 10mm, verde, fumê, jateado, sem puxador — só se o cliente disser)
- Porta de correr 1,20 x 2,10 2 folhas  (ou 3/4 folhas; acrescente: com fechadura, com régua, 2 puxadores — só se pedir)
- Janela fixa/móvel 1,50 x 1,10         (ou "Janela móvel/móvel", "Janela 4 folhas"; se o modelo não foi dito escreva só "Janela 1,50 x 1,10")
- Basculante 0,60 x 0,40
- Fechamento de pia 1,80 x 0,80
- Espelho 1,00 x 0,60                   (botão francês: "4 botões" só se disser a quantidade; se só disser "com botão", escreva "com botões")
- Só o vidro 0,43 x 0,43 8mm            (troca de vidro / vidro avulso; "jateado" se fosco)
- Itens do catálogo (escreva o nome exatamente como na lista, com medidas se tiver):
${cat}

REGRAS:
1. Converta medidas: "80 por 2,10" = 0,80 x 2,10; "1 metro e sessenta" = 1,60; "160cm" = 1,60; "60x40cm" = 0,60 x 0,40. Se o cliente der só uma medida do box, escreva "Box 1,60" (sem altura).
2. Quantidade maior que 1: termine a linha com "2 unidades".
3. Nunca invente medida, cor, espessura ou modelo que o cliente não disse. Se faltar a medida, escreva a linha sem medida (ex.: "Porta de abrir").
4. Ignore cumprimentos, perguntas de preço, prazos e assuntos que não são pedidos.
5. Janela "de correr com uma parte fixa" = Janela fixa/móvel; "as duas partes correm" = Janela móvel/móvel.
6. Porta sem dizer se é de abrir ou de correr: escreva "Porta de abrir ..." e coloque em "duvidas": "Confirmar se a porta é de abrir ou de correr".
7. Peça quebrada (puxador, roldana, fechadura, dobradiça) = "Troca de ferragens", A NÃO SER que um serviço da própria loja cubra isso (ex.: "Manutenção de box" para roldana ou regulagem do box).
8. Se um pedido não se encaixa em nada da lista, coloque em "duvidas" explicando curto o que não ficou claro.
9. Responda SOMENTE com JSON: {"itens":["linha 1","linha 2"],"duvidas":["..."]}

EXEMPLO
Mensagem: "oi, qto fica um box 1,40 por 1,85 fume e 3 espelhos redondos? e uma porta pro quarto 70x210"
Resposta: {"itens":["Box 1,40 x 1,85 fumê","Espelho 3 unidades","Porta de abrir 0,70 x 2,10"],"duvidas":["Espelhos: qual a medida?","Confirmar se a porta é de abrir ou de correr"]}`;
}

// Limpa e valida a resposta da IA (é texto não confiável): só linhas curtas, sem HTML.
function cleanAiOutput(raw) {
  let o = raw;
  if (typeof o === "string") {
    const m = o.match(/\{[\s\S]*\}/);
    try { o = JSON.parse(m ? m[0] : o); } catch { o = { itens: o.split(/\n+/) }; }
  }
  const line = s => String(s || "").replace(/[<>{}\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
  const itens = (Array.isArray(o && o.itens) ? o.itens : []).map(line).filter(Boolean).slice(0, 30);
  const duvidas = (Array.isArray(o && o.duvidas) ? o.duvidas : []).map(line).filter(Boolean).slice(0, 10);
  return { itens, duvidas };
}

const AI_LINES_PROMPT = `Você ajuda uma vidraçaria (Oásis Vidros, Bahia) a montar um documento (orçamento, pedido concluído ou recibo). Recebe um texto livre, informal e às vezes com erros, com os dados do cliente e os serviços e produtos. Separe os DADOS DO DOCUMENTO e as LINHAS de serviços.
Responda SOMENTE com JSON, sem texto antes ou depois, neste formato:
{"doc":{"tipo":"rec","cliente":"Maria Souza","telefone":"(75) 98888-1234","endereco":"Rua das Flores, 10","bairro":"Centro","cidade":"Feira de Santana","cep":"","email":"","condicoes":"Cartão de crédito em 4x","pagamento":"cartao"},"linhas":[{"d":"Instalação de box de vidro temperado 8 mm","q":1,"v":450}]}
Regras do "doc" (use "" quando o texto não disser; NUNCA invente):
- tipo: "rec" se for recibo (ex.: "recibo", "recebi", "já pagou", "quitado"); "ped" se for pedido concluído (ex.: "pedido concluído", "serviço concluído", "instalado e entregue"); "orc" se pedir orçamento; senão "".
- cliente: nome da pessoa ou empresa cliente (não é o nome da vidraçaria). Primeiras letras maiúsculas.
- telefone, endereco (rua e número), bairro, cidade, cep, email: só se estiverem no texto.
- condicoes: como vai pagar, curto e claro. Ex.: "Cartão de crédito em 4x", "50% de entrada e o restante na entrega", "À vista no PIX", "Pago no dinheiro".
- pagamento: "pix", "dinheiro" ou "cartao" se o texto disser a forma; senão "".
Regras das "linhas":
- d: descrição clara e curta do serviço ou produto, como deve aparecer no documento. Corrija a ortografia. Só a primeira letra da descrição é maiúscula (ex.: "Instalação de box fumê 1,40 x 1,90", e não "Instalação De Box Fumê"). Quando o texto conta o que foi feito, descreva o serviço (ex.: "troquei 4 roldanas" → "Troca de roldana"). Mantenha medidas, cores e detalhes. Não coloque preço nem quantidade na descrição.
- q: quantidade (número inteiro). Se não for dita, use 1.
- v: valor UNITÁRIO em reais, como número (ex.: 1250.5). Use só valores que estão no texto. Se o texto der o total de várias unidades (ex.: "2 espelhos por 300"), divida pela quantidade. Se não houver valor, use 0. NUNCA invente preço. Parcelas ("4x de 100") não são serviços.
- Nome, telefone, endereço e forma de pagamento NÃO viram linhas. Ignore cumprimentos e conversa.
- No máximo 30 linhas.`;
function aiJson(raw) {
  let o = raw;
  if (typeof o === "string") { const m = o.match(/\{[\s\S]*\}/); try { o = JSON.parse(m ? m[0] : o); } catch { o = {}; } }
  return o && typeof o === "object" ? o : {};
}
function cleanAiDoc(raw) {
  const d = aiJson(raw).doc || {}, t = (v, n) => String(v == null ? "" : v).replace(/[<>{}\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const o = {
    tipo: ["orc", "ped", "rec"].includes(d.tipo) ? d.tipo : "",
    cliente: t(d.cliente, 80), telefone: t(d.telefone, 20).replace(/[^\d()+\- ]/g, "").trim(),
    endereco: t(d.endereco, 120), bairro: t(d.bairro, 60), cidade: t(d.cidade, 60),
    cep: t(d.cep, 9).replace(/[^\d-]/g, ""), email: t(d.email, 80), condicoes: t(d.condicoes, 120),
    pagamento: ["pix", "dinheiro", "cartao"].includes(d.pagamento) ? d.pagamento : ""
  };
  if (o.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) o.email = "";
  if (o.telefone.replace(/\D/g, "").length < 8) o.telefone = "";
  if (o.cep.replace(/\D/g, "").length !== 8) o.cep = "";
  return o;
}
function cleanAiLines(raw) {
  const o = aiJson(raw);
  const L = Array.isArray(o && o.linhas) ? o.linhas : [];
  return L.slice(0, 30).map(x => {
    let d = String((x && x.d) || "").replace(/[<>{}\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
    d = d.replace(/ (De|Do|Da|Dos|Das|E|Com|Para|Em|No|Na|Nos|Nas|Sem|Por|A|O|Ao)(?= )/g, w => w.toLowerCase());
    let q = Math.round(Number(x && x.q)); if (!(q >= 1 && q <= 999)) q = 1;
    let v = Number(typeof (x && x.v) === "string" ? x.v.replace(/\./g, "").replace(",", ".") : x && x.v); if (!(v >= 0 && v <= 1e6)) v = 0;
    return { d, q, v: Math.round(v * 100) / 100 };
  }).filter(x => x.d);
}

const PAY_KINDS = ["entrada", "parcela", "pagamento"];
const PAY_STATUS = ["pendente", "pago", "cancelado"];
const PAY_METHODS = ["", "pix", "dinheiro", "cartao_credito", "cartao_debito", "transferencia", "boleto", "cheque", "outro"];
function isoDate(v, label, required) {
  const d = str(v, 10, required, label);
  if (!d) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d + "T00:00:00Z"))) throw new HttpError(400, `${label} inválida`);
  return d;
}
function cleanPayment(b) {
  const kind = str(b.kind || "pagamento", 20, true, "tipo");
  if (!PAY_KINDS.includes(kind)) throw new HttpError(400, "Tipo de pagamento inválido");
  const status = str(b.status || "pendente", 20, true, "situação");
  if (!PAY_STATUS.includes(status)) throw new HttpError(400, "Situação inválida");
  const method = str(b.method, 20, false, "forma de pagamento");
  if (!PAY_METHODS.includes(method)) throw new HttpError(400, "Forma de pagamento inválida");
  const amount = num(b.amount, "valor");
  if (!(amount > 0)) throw new HttpError(400, "Informe um valor maior que zero");
  const installment = str(b.installment, 7, false, "parcela");
  if (installment && !/^\d{1,2}\/\d{1,2}$/.test(installment)) throw new HttpError(400, "Parcela inválida");
  /* várias formas no mesmo pagamento: "dinheiro:1000.00;pix:600.00" (2 a 4 partes, soma = valor) */
  let split = str(b.split, 200, false, "formas de pagamento");
  if (split) {
    const parts = split.split(";");
    if (parts.length < 2 || parts.length > 4) throw new HttpError(400, "Use de 2 a 4 formas de pagamento");
    let sum = 0;
    for (const x of parts) {
      const m = /^([a-z_]{2,20}):(\d{1,9}(?:\.\d{1,2})?)$/.exec(x);
      if (!m || !m[1] || !PAY_METHODS.includes(m[1]) || !(+m[2] > 0)) throw new HttpError(400, "Formas de pagamento inválidas");
      sum += Math.round(+m[2] * 100);
    }
    if (Math.abs(sum - Math.round(amount * 100)) > 1) throw new HttpError(400, "A soma das formas de pagamento precisa dar o valor total");
  }
  const due_date = isoDate(b.due_date, "Data de vencimento", true);
  let paid_date = isoDate(b.paid_date, "Data do pagamento", false);
  if (status === "pago" && !paid_date) throw new HttpError(400, "Informe a data do pagamento");
  if (status !== "pago") paid_date = null;
  const last_charge = isoDate(b.last_charge, "Data da última cobrança", false);
  return {
    kind, status, method, split: split || null, last_charge, amount, installment, due_date, paid_date,
    quote_id: b.quote_id ? uuid(b.quote_id) : null,
    client_id: b.client_id ? uuid(b.client_id) : null,
    client_name: str(b.client_name, 200, false, "cliente"),
    phone: str(b.phone, 40, false, "telefone"),
    notes: str(b.notes, 2000, false, "observações"),
  };
}

// ---------- Histórico de atividades (quem fez o quê) ----------
// Fica só no servidor; só administradores leem. Nunca guarda senha, código de convite ou texto de mensagem.
const AUD_LBL = {
  clients: { name: "nome", phone: "telefone", whatsapp: "WhatsApp", email: "e-mail", doc: "CPF/CNPJ", address: "endereço", district: "bairro", city: "cidade", cep: "CEP", notes: "observações" },
  quotes: { client_name: "cliente", phone: "telefone", status: "situação", total: "valor", data: "itens", text: "texto" },
  events: { kind: "tipo", status: "situação", date: "data", time: "hora", title: "título", client_name: "cliente", address: "endereço" },
  payments: { kind: "tipo", status: "situação", method: "forma", split: "formas", amount: "valor", installment: "parcela", due_date: "vencimento", paid_date: "data do pagamento", client_name: "cliente", notes: "observações" },
};
const AUD_ST = { rascunho: "rascunho", enviado: "enviado", aprovado: "aprovado", recusado: "recusado", pendente: "a receber", pago: "pago", cancelado: "cancelado", agendado: "agendado", concluido: "concluído" };
const brlS = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dBR = d => d ? String(d).split("-").reverse().join("/") : "";
function audDesc(t, r) {
  if (!r) return "";
  if (t === "clients") return "Cliente " + (r.name || "");
  if (t === "quotes") return "Orçamento" + (r.number ? " nº " + r.number : "") + (r.client_name ? " · " + r.client_name : "") + (r.total ? " · " + brlS(r.total) : "");
  if (t === "events") return "Compromisso" + (r.title ? " " + r.title : "") + (r.client_name ? " · " + r.client_name : "") + (r.date ? " · " + dBR(r.date) + (r.time ? " " + r.time : "") : "");
  if (t === "payments") return ({ entrada: "Entrada", parcela: "Parcela", pagamento: "Pagamento" }[r.kind] || "Pagamento") + (r.installment ? " " + r.installment : "") + (r.client_name ? " · " + r.client_name : "") + " · " + brlS(r.amount);
  return t;
}
function audVal(k, v) { if (v === null || v === undefined || v === "") return "—"; if (k === "status") return AUD_ST[v] || v; if (k === "amount" || k === "total") return brlS(v); if (/_date$|^date$/.test(k)) return dBR(v); return String(v).slice(0, 40); }
function uaShort(ua) {
  ua = String(ua || "");
  const dev = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "aparelho";
  const br = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "navegador";
  return dev + " · " + br;
}
async function audit(env, user, action, entity, entityId, summary, ip) {
  try {
    await env.DB.prepare("INSERT INTO audit_log(at,user_id,user_name,action,entity,entity_id,summary,ip) VALUES(?,?,?,?,?,?,?,?)")
      .bind(Date.now(), user ? user.id : null, user ? String(user.name || user.email || "") : "", action, entity || null, entityId || null, String(summary || "").slice(0, 500), ip || null).run();
  } catch (e) { /* o histórico nunca pode impedir o trabalho */ }
}

async function upsert(env, table, id, fields, baseVersion, user, extraInsert) {
  const now = Date.now();
  const cur = await env.DB.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(id).first();
  if (!cur) {
    const cols = Object.keys(fields);
    const vals = cols.map(k => fields[k]);
    let sql = `INSERT INTO ${table}(id,${cols.join(",")},version,deleted,created_at,created_by,updated_at,updated_by${extraInsert ? "," + extraInsert.col : ""}) VALUES(?,${cols.map(() => "?").join(",")},1,0,?,?,?,?${extraInsert ? "," + extraInsert.expr : ""})`;
    await env.DB.prepare(sql).bind(id, ...vals, now, user.id, now, user.id).run();
    const row = await env.DB.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(id).first();
    await audit(env, user, "criou", table, id, audDesc(table, row) + (table === "payments" ? " (" + (AUD_ST[row.status] || row.status) + ")" : ""));
    return row;
  } else {
    if (cur.deleted) throw new HttpError(409, "Este registro foi excluído em outro aparelho.", { conflict: true, current: cur });
    if (baseVersion !== cur.version) throw new HttpError(409, "Este registro foi alterado em outro aparelho.", { conflict: true, current: cur });
    const cols = Object.keys(fields);
    const r = await env.DB.prepare(`UPDATE ${table} SET ${cols.map(k => k + "=?").join(",")},version=version+1,updated_at=?,updated_by=? WHERE id=? AND version=?`)
      .bind(...cols.map(k => fields[k]), now, user.id, id, cur.version).run();
    if (!r.meta.changes) throw new HttpError(409, "Este registro foi alterado em outro aparelho.", { conflict: true, current: await env.DB.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(id).first() });
    const row = await env.DB.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(id).first();
    const L = AUD_LBL[table] || {}, ch = [];
    for (const k of Object.keys(L)) if (k in fields && String(cur[k] ?? "") !== String(row[k] ?? "")) ch.push(k === "data" || k === "text" || k === "notes" ? L[k] : L[k] + ": " + audVal(k, cur[k]) + " → " + audVal(k, row[k]));
    const charged = table === "payments" && row.last_charge && row.last_charge !== cur.last_charge;
    if (ch.length || charged) await audit(env, user, charged && !ch.length ? "cobrou no WhatsApp" : "alterou", table, id, audDesc(table, row) + (ch.length ? " — " + ch.join("; ") : ""));
    return row;
  }
}

async function softDelete(env, table, id, baseVersion, user) {
  const cur = await env.DB.prepare(`SELECT version,deleted FROM ${table} WHERE id=?`).bind(id).first();
  if (!cur) throw new HttpError(404, "Registro não encontrado");
  if (cur.deleted) return { ok: true };
  if (baseVersion !== cur.version) throw new HttpError(409, "Este registro foi alterado em outro aparelho. Atualize antes de excluir.", { conflict: true, current: await env.DB.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(id).first() });
  await env.DB.prepare(`UPDATE ${table} SET deleted=1,version=version+1,updated_at=?,updated_by=? WHERE id=? AND version=?`).bind(Date.now(), user.id, id, cur.version).run();
  await audit(env, user, "excluiu", table, id, audDesc(table, await env.DB.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(id).first()));
  return { ok: true };
}

// ---------- WhatsApp (Meta Cloud API, modo coexistência) ----------
// O assistente só RECEBE: mensagens dos clientes, mensagens que a equipe mandou pelo app (ecos),
// histórico e contatos. Quem responde é o próprio app WhatsApp Business (grátis).
const WA_MAX_BODY = 4 * 1024 * 1024;
async function waCfg(env) {
  const r = await env.DB.prepare("SELECT k,v FROM wa_config").all();
  const o = {}; for (const x of r.results || []) o[x.k] = x.v; return o;
}
async function waSet(env, k, v) {
  if (v === null) return env.DB.prepare("DELETE FROM wa_config WHERE k=?").bind(k).run();
  return env.DB.prepare("INSERT INTO wa_config(k,v,updated_at) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,updated_at=excluded.updated_at").bind(k, String(v), Date.now()).run();
}
async function hmacHex(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
// número do cliente → só dígitos com 55; celulares antigos sem o 9 ganham o 9
function waPhone(v) {
  let d = digits(String(v || ""));
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (d.length === 12 && d.startsWith("55") && /[6-9]/.test(d[4])) d = d.slice(0, 4) + "9" + d.slice(4);
  return d.slice(0, 20);
}
function waNational(d) { return d.startsWith("55") && d.length >= 12 ? d.slice(2) : d; }
function waFmt(d) { const n = waNational(d); return n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}` : n.length === 10 ? `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}` : "+" + d; }
function waText(m) {
  const t = String(m.type || "");
  const cap = x => (x && x.caption ? ": " + x.caption : "");
  let s;
  switch (t) {
    case "text": s = m.text && m.text.body; break;
    case "image": s = "📷 Foto" + cap(m.image); break;
    case "video": s = "🎥 Vídeo" + cap(m.video); break;
    case "audio": case "voice": s = "🎤 Áudio"; break;
    case "document": s = "📄 " + ((m.document && (m.document.filename || m.document.caption)) || "Documento"); break;
    case "sticker": s = "Figurinha"; break;
    case "location": s = "📍 Localização" + (m.location && (m.location.name || m.location.address) ? ": " + [m.location.name, m.location.address].filter(Boolean).join(" — ") : ""); break;
    case "contacts": s = "👤 Contato" + (m.contacts && m.contacts[0] && m.contacts[0].name ? ": " + m.contacts[0].name.formatted_name : ""); break;
    case "reaction": s = "Reagiu " + ((m.reaction && m.reaction.emoji) || ""); break;
    case "button": s = m.button && m.button.text; break;
    case "interactive": { const i = m.interactive || {}; s = (i.button_reply && i.button_reply.title) || (i.list_reply && i.list_reply.title) || "Resposta"; break; }
    case "revoke": s = "🚫 Mensagem apagada"; break;
    case "unsupported": s = "⚠️ Tipo de mensagem que o WhatsApp não entrega para sistemas (ex.: figurinha animada com som, enquete, visualização única). Veja no celular da loja."; break;
    case "edit": s = "✏️ " + ((m.edit && m.edit.message && m.edit.message.text && m.edit.message.text.body) || "Mensagem editada"); break;
    default: s = "[" + (t || "mensagem") + "]";
  }
  return String(s || "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, 4000);
}
// código da mídia na Meta (por enquanto só fotos são exibidas; o resto fica guardado para depois)
function waMediaOf(m) {
  const t = String(m && m.type || ""); if (!["image", "sticker", "audio", "voice", "video", "document"].includes(t)) return null;
  const x = m[t]; const id = x && String(x.id || ""); if (!/^\d{5,30}$/.test(id)) return null;
  return { id, mime: String(x.mime_type || "").slice(0, 80) };
}
const WA_UP_MAX = 16 * 1024 * 1024;
// confere o tipo real do arquivo pelos primeiros bytes (não confia no nome nem no tipo enviado pelo navegador)
function waSniff(b, name) {
  const s = (i, str) => [...str].every((ch, k) => b[i + k] === ch.charCodeAt(0));
  const ext = String(name).toLowerCase().split(".").pop();
  if (b.length < 12) return null;
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return { type: "image", mime: "image/jpeg", ext: "jpg" };
  if (s(0, "\x89PNG")) return { type: "image", mime: "image/png", ext: "png" };
  if (s(0, "%PDF-")) return { type: "document", mime: "application/pdf", ext: "pdf" };
  if (s(0, "OggS")) return { type: "audio", mime: "audio/ogg", ext: "ogg" };
  if (s(0, "ID3") || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0 && ext === "mp3")) return { type: "audio", mime: "audio/mpeg", ext: "mp3" };
  if (s(4, "ftyp")) {
    const brand = String.fromCharCode(...b.slice(8, 12));
    if (/^M4A /.test(brand) || ext === "m4a" || ext === "aac") return { type: "audio", mime: "audio/mp4", ext: "m4a" };
    return { type: "video", mime: "video/mp4", ext: "mp4" };
  }
  if (s(0, "PK\x03\x04")) {
    if (ext === "docx") return { type: "document", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext };
    if (ext === "xlsx") return { type: "document", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext };
    if (ext === "pptx") return { type: "document", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", ext };
    return null;
  }
  if (b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) {
    if (ext === "doc") return { type: "document", mime: "application/msword", ext };
    if (ext === "xls") return { type: "document", mime: "application/vnd.ms-excel", ext };
    return null;
  }
  return null;
}
let WA_MEDIA_OK = false;
async function waMediaTable(env) {
  if (WA_MEDIA_OK) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS wa_media (msg_id TEXT PRIMARY KEY, media_id TEXT NOT NULL, mime TEXT, created_at INTEGER NOT NULL)").run();
  WA_MEDIA_OK = true;
}
function waTs(v) { const n = Number(v); return Number.isFinite(n) && n > 1e9 ? (n < 1e12 ? n * 1000 : n) : Date.now(); }
function bahiaDate(ms) { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" }).format(new Date(ms)); }

async function waFindClient(env, phone) {
  const n = waNational(phone); if (n.length < 10) return null;
  const last8 = n.slice(-8), ddd = n.slice(0, 2);
  const r = await env.DB.prepare("SELECT id,phone_digits FROM clients WHERE deleted=0 AND phone_digits LIKE ? LIMIT 20").bind("%" + last8).all();
  for (const c of r.results || []) { let d = c.phone_digits || ""; if (d.startsWith("55") && d.length >= 12) d = d.slice(2); d = d.replace(/^0+/, ""); if (d.length < 10 || d.startsWith(ddd)) return c.id; }
  return null;
}

async function waProcess(env, payload, cfg) {
  const now = Date.now(), msgs = [], contacts = [], names = {};
  const onlyPhone = cfg && cfg.phone_id;
  let events = 0, skipped = 0;
  for (const entry of (payload && payload.entry) || []) for (const ch of entry.changes || []) {
    const v = ch.value || {}, f = ch.field;
    // depois que o número da loja foi conectado, ignora eventos de outros números (ex.: número de teste da Meta)
    if (onlyPhone && v.metadata && v.metadata.phone_number_id && String(v.metadata.phone_number_id) !== onlyPhone) { skipped++; continue; }
    if (f === "messages") {
      for (const c of v.contacts || []) if (c && c.wa_id && c.profile && c.profile.name) names[waPhone(c.wa_id)] = String(c.profile.name).slice(0, 120);
      for (const m of v.messages || []) if (m && m.id && m.from) msgs.push({ id: String(m.id).slice(0, 200), phone: waPhone(m.from), dir: "in", type: String(m.type || "").slice(0, 20), body: waText(m), ts: waTs(m.timestamp), seen: false, media: waMediaOf(m) });
    } else if (f === "smb_message_echoes") {
      for (const m of v.message_echoes || []) if (m && m.id && m.to) msgs.push({ id: String(m.id).slice(0, 200), phone: waPhone(m.to), dir: "out", type: String(m.type || "").slice(0, 20), body: waText(m), ts: waTs(m.timestamp), seen: true, media: waMediaOf(m) });
    } else if (f === "history") {
      for (const h of v.history || []) for (const th of h.threads || []) {
        const phone = waPhone(th.id); if (!phone) continue;
        for (const m of th.messages || []) if (m && m.id) {
          const dir = waPhone(m.from) === phone ? "in" : "out", st = m.history_context && m.history_context.status;
          msgs.push({ id: String(m.id).slice(0, 200), phone, dir, type: String(m.type || "").slice(0, 20), body: waText(m), ts: waTs(m.timestamp), seen: dir === "out" || st === "read" || st === "played", hist: true, media: waMediaOf(m) });
        }
      }
    } else if (f === "smb_app_state_sync") {
      for (const s of v.state_sync || []) if (s && s.type === "contact" && s.contact && s.contact.phone_number) {
        const name = String(s.contact.full_name || s.contact.first_name || "").trim().slice(0, 120);
        contacts.push({ phone: waPhone(s.contact.phone_number), name: s.action === "remove" ? null : name || null });
      }
    }
    events++;
  }
  const st = [];
  for (const c of contacts) if (c.phone) st.push(env.DB.prepare("INSERT INTO wa_contacts(phone,name,updated_at) VALUES(?,?,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,updated_at=excluded.updated_at").bind(c.phone, c.name, now));
  if (msgs.some(m => m.media)) await waMediaTable(env);
  for (const m of msgs) if (m.phone) {
    st.push(env.DB.prepare("INSERT OR IGNORE INTO wa_msgs(id,phone,dir,type,body,ts,created_at) VALUES(?,?,?,?,?,?,?)").bind(m.id, m.phone, m.dir, m.type, m.body, m.ts, now));
    if (m.media) st.push(env.DB.prepare("INSERT OR IGNORE INTO wa_media(msg_id,media_id,mime,created_at) VALUES(?,?,?,?)").bind(m.id, m.media.id, m.media.mime, now));
  }
  // resumo de cada conversa
  const phones = [...new Set(msgs.map(m => m.phone).filter(Boolean))];
  for (const ph of phones) {
    const seenTs = Math.max(0, ...msgs.filter(m => m.phone === ph && m.hist && m.dir === "in" && m.seen).map(m => m.ts));
    st.push(env.DB.prepare("INSERT INTO wa_threads(phone,name,updated_at) VALUES(?,?,?) ON CONFLICT(phone) DO UPDATE SET name=COALESCE(excluded.name,wa_threads.name)").bind(ph, names[ph] || null, now));
    st.push(env.DB.prepare(`UPDATE wa_threads SET
      last_ts=COALESCE((SELECT MAX(ts) FROM wa_msgs WHERE phone=?1),0),
      last_in_ts=COALESCE((SELECT MAX(ts) FROM wa_msgs WHERE phone=?1 AND dir='in'),0),
      last_out_ts=COALESCE((SELECT MAX(ts) FROM wa_msgs WHERE phone=?1 AND dir='out'),0),
      last_body=(SELECT body FROM wa_msgs WHERE phone=?1 ORDER BY ts DESC LIMIT 1),
      last_dir=(SELECT dir FROM wa_msgs WHERE phone=?1 ORDER BY ts DESC LIMIT 1),
      done_ts=MAX(done_ts,?3), updated_at=?2 WHERE phone=?1`).bind(ph, now, seenTs));
    st.push(env.DB.prepare("UPDATE wa_threads SET unread=(SELECT COUNT(*) FROM wa_msgs WHERE phone=?1 AND dir='in' AND ts>MAX(wa_threads.last_out_ts,wa_threads.done_ts)) WHERE phone=?1").bind(ph));
  }
  for (let i = 0; i < st.length; i += 80) await env.DB.batch(st.slice(i, i + 80));
  // cria o cliente automaticamente para quem mandou mensagem (se ainda não existe)
  for (const ph of phones) {
    const t = await env.DB.prepare("SELECT t.client_id,t.name,c.name AS cname,(SELECT MIN(ts) FROM wa_msgs WHERE phone=t.phone) AS first,(SELECT COUNT(*) FROM wa_msgs WHERE phone=t.phone AND dir='in') AS nin FROM wa_threads t LEFT JOIN wa_contacts c ON c.phone=t.phone WHERE t.phone=?").bind(ph).first();
    if (!t || t.client_id || !t.nin) continue;
    let cid = await waFindClient(env, ph);
    if (!cid) {
      cid = crypto.randomUUID();
      const nat = waNational(ph);
      await env.DB.prepare("INSERT INTO clients(id,name,phone,phone_digits,whatsapp,notes,first_contact,version,deleted,created_at,created_by,updated_at,updated_by) VALUES(?,?,?,?,?,?,?,1,0,?,?,?,?)")
        .bind(cid, (t.cname || t.name || waFmt(ph)).slice(0, 200), waFmt(ph), nat, waFmt(ph), "Criado automaticamente pelo WhatsApp.", bahiaDate(t.first || now), now, "whatsapp", now, "whatsapp").run();
    }
    await env.DB.prepare("UPDATE wa_threads SET client_id=? WHERE phone=?").bind(cid, ph).run();
  }
  // contato salvo na agenda depois: atualiza o nome do cliente criado automaticamente
  for (const c of contacts) if (c.phone && c.name) {
    await env.DB.prepare("UPDATE clients SET name=?,version=version+1,updated_at=?,updated_by='whatsapp' WHERE id=(SELECT client_id FROM wa_threads WHERE phone=?) AND created_by='whatsapp' AND deleted=0 AND name<>?").bind(c.name, now, c.phone, c.name).run();
  }
  return { events, skipped, msgs: msgs.length, contacts: contacts.length };
}

async function waHook(req, env, url) {
  const tok = url.pathname.slice("/api/wa/hook/".length);
  const cfg = await waCfg(env);
  if (!cfg.token || !safeEq(tok, cfg.token)) return new Response("Not found", { status: 404, headers: SEC_HEADERS });
  if (req.method === "GET") {
    const mode = url.searchParams.get("hub.mode"), vt = url.searchParams.get("hub.verify_token") || "", ch = url.searchParams.get("hub.challenge") || "";
    if (mode === "subscribe" && safeEq(vt, cfg.token) && /^[\w-]{1,200}$/.test(ch)) return new Response(ch, { headers: { "Content-Type": "text/plain", ...SEC_HEADERS } });
    return new Response("Forbidden", { status: 403, headers: SEC_HEADERS });
  }
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: SEC_HEADERS });
  if (Number(req.headers.get("content-length") || 0) > WA_MAX_BODY) return new Response("Too large", { status: 413, headers: SEC_HEADERS });
  const raw = await req.text();
  if (raw.length > WA_MAX_BODY) return new Response("Too large", { status: 413, headers: SEC_HEADERS });
  if (cfg.app_secret) {
    const sig = req.headers.get("x-hub-signature-256") || "";
    if (!safeEq(sig, "sha256=" + await hmacHex(cfg.app_secret, raw))) {
      await waSet(env, "last_error", Date.now() + "|assinatura inválida");
      return new Response("Invalid signature", { status: 401, headers: SEC_HEADERS });
    }
  }
  let payload; try { payload = JSON.parse(raw); } catch { return new Response("Bad JSON", { status: 400, headers: SEC_HEADERS }); }
  try {
    const r = await waProcess(env, payload, cfg);
    await waSet(env, "last_event", Date.now() + "|" + r.msgs + "|" + r.contacts);
  } catch (e) { console.error("wa", e); await waSet(env, "last_error", Date.now() + "|erro ao processar"); return new Response("Error", { status: 500, headers: SEC_HEADERS }); }
  return new Response("ok", { headers: { "Content-Type": "text/plain", ...SEC_HEADERS } });
}
// ---------- Coexistência (cadastro incorporado da Meta) ----------
const GRAPH_V = "v25.0";
const WA_WINDOW = 24 * 3600 * 1000; // janela de atendimento do WhatsApp: resposta livre até 24 h depois da última mensagem do cliente
async function graphReq(u, method, token, payload) {
  let r;
  const headers = token ? { Authorization: "Bearer " + token } : {};
  if (payload !== undefined) headers["Content-Type"] = "application/json";
  try { r = await fetch(u, { method, headers, body: payload !== undefined ? JSON.stringify(payload) : undefined, signal: AbortSignal.timeout(15000) }); }
  catch { throw new HttpError(502, "Não foi possível falar com a Meta agora. Tente de novo em instantes."); }
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok || j.error) {
    const code = j.error && j.error.code;
    if (code === 133010) throw new HttpError(502, "O número ainda não está registrado na API do WhatsApp. Uma administradora pode registrar em Ajustes → WhatsApp → Registrar número.");
    if (code === 131030) throw new HttpError(502, "Esse número não está na lista de destinatários do número de teste (painel da Meta → Etapa 1 → Destinatário).");
    const msg = (j.error && (j.error.error_user_msg || j.error.message)) || "HTTP " + r.status;
    throw new HttpError(502, "A Meta recusou: " + String(msg).replace(/[A-Za-z0-9]{40,}/g, "…").slice(0, 200));
  }
  return j;
}
async function waSyncReq(env, G, phoneId, tok) {
  const res = {};
  for (const t of ["smb_app_state_sync", "history"]) {
    try {
      await graphReq(G + "/" + phoneId + "/smb_app_data?" + new URLSearchParams({ messaging_product: "whatsapp", sync_type: t }), "POST", tok);
      res[t] = "ok";
    } catch (e) { res[t] = e.message; }
  }
  if (res.history === "ok" || res.smb_app_state_sync === "ok") await waSet(env, "sync_at", Date.now());
  return res;
}
async function waCfgJson(env, url) {
  const c = await waCfg(env);
  const [nt, nm] = await env.DB.batch([env.DB.prepare("SELECT COUNT(*) AS n FROM wa_threads"), env.DB.prepare("SELECT COUNT(*) AS n FROM wa_msgs")]);
  return { connected: !!c.token, hook_url: c.token ? url.origin + "/api/wa/hook/" + c.token : null, verify_token: c.token || null, has_secret: !!c.app_secret,
    last_event: c.last_event ? Number(c.last_event.split("|")[0]) : null, last_error: c.last_error || null, threads: nt.results[0].n, messages: nm.results[0].n,
    es: { app_id: c.es_app_id || null, config_id: c.es_config_id || null, phone_id: c.phone_id || null, phone: c.phone_display || null, name: c.phone_name || null,
      at: c.es_at ? Number(c.es_at) : null, mode: c.es_mode || null, registered_at: c.registered_at ? Number(c.registered_at) : null, waba_id: c.waba_id || null, sync_at: c.sync_at ? Number(c.sync_at) : null, has_token: !!c.es_token, connect_url: url.origin + "/wa-conectar" } };
}

function waPhoneParam(v) { const d = digits(v); if (d.length < 8 || d.length > 20) throw new HttpError(400, "Número inválido"); return d; }

// ---------- Avisos da agenda (notificação no celular / Web Push) ----------
// Padrão aberto do navegador (RFC 8030/8291/8292). A mensagem vai criptografada de ponta a ponta para o aparelho.
// A chave privada (VAPID) é criada aqui e guardada em wa_config (fora da sincronização e do backup).
let PUSH_OK = false;
async function pushTables(env) {
  if (PUSH_OK) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS push_subs (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, lead INTEGER NOT NULL DEFAULT 60, morning INTEGER NOT NULL DEFAULT 1, scope TEXT NOT NULL DEFAULT 'mine', created_at INTEGER NOT NULL, last_ok INTEGER, fails INTEGER NOT NULL DEFAULT 0)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_push_user ON push_subs(user_id)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS push_sent (k TEXT PRIMARY KEY, at INTEGER NOT NULL)")]);
  PUSH_OK = true;
}
function b64uDec(s) { s = String(s || "").replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function pCat(...a) { let n = 0; a.forEach(x => n += x.length); const r = new Uint8Array(n); let o = 0; a.forEach(x => { r.set(x, o); o += x.length; }); return r; }
const pEnc = s => enc.encode(s);
async function hmac(key, data) { const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return new Uint8Array(await crypto.subtle.sign("HMAC", k, data)); }
async function vapidKeys(env) {
  const c = await env.DB.prepare("SELECT v FROM wa_config WHERE k='vapid'").first();
  let jwk = c && JSON.parse(c.v);
  if (!jwk) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    await env.DB.prepare("INSERT OR IGNORE INTO wa_config(k,v,updated_at) VALUES('vapid',?,?)").bind(JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }), Date.now()).run();
    jwk = JSON.parse((await env.DB.prepare("SELECT v FROM wa_config WHERE k='vapid'").first()).v);
  }
  const pub = b64u(pCat(new Uint8Array([4]), b64uDec(jwk.x), b64uDec(jwk.y)));
  const priv = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return { pub, priv };
}
function pushHostOk(env, ep) {
  let u; try { u = new URL(ep); } catch { return false; }
  if (env.PUSH_TEST_ORIGIN && u.origin === env.PUSH_TEST_ORIGIN) return true;
  if (u.protocol !== "https:" || u.port) return false;
  const h = u.hostname;
  return ["fcm.googleapis.com", "android.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com"].includes(h) || h.endsWith(".push.apple.com") || h.endsWith(".notify.windows.com");
}
// envia uma notificação; devolve o status HTTP do serviço de push (201 = entregue para o aparelho)
async function pushSend(env, sub, payload, origin) {
  if (!pushHostOk(env, sub.endpoint)) return 400;
  const V = await vapidKeys(env);
  const ua = b64uDec(sub.p256dh), auth = b64uDec(sub.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hmac(await hmac(auth, ecdh), pCat(pEnc("WebPush: info\0"), ua, asPub, new Uint8Array([1])));
  const salt = rand(16), prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, pCat(pEnc("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, pCat(pEnc("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, pCat(pEnc(JSON.stringify(payload)), new Uint8Array([2]))));
  const head = new Uint8Array(21); head.set(salt, 0); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
  const body = pCat(head, asPub, ct);
  const aud = new URL(sub.endpoint).origin;
  const jh = b64u(pEnc(JSON.stringify({ typ: "JWT", alg: "ES256" }))), jc = b64u(pEnc(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: origin || "https://oasis-assist.workers.dev" })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, V.priv, pEnc(jh + "." + jc)));
  let r;
  try { r = await fetch(sub.endpoint, { method: "POST", headers: { Authorization: "vapid t=" + jh + "." + jc + "." + b64u(sig) + ", k=" + V.pub, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "3600", Urgency: "high" }, body, signal: AbortSignal.timeout(15000) }); }
  catch (e) { await waSet(env, "push_last", JSON.stringify({ at: Date.now(), st: 0, host: new URL(sub.endpoint).host, err: String(e && e.message || e).slice(0, 200) })); return 0; }
  const st = r.status;
  // diagnóstico: guarda a última resposta do serviço de avisos (sem dados do cliente)
  const why = st >= 200 && st < 300 ? "" : (await r.text().catch(() => "")).replace(/[A-Za-z0-9_-]{60,}/g, "…").slice(0, 300);
  await waSet(env, "push_last", JSON.stringify({ at: Date.now(), st, host: new URL(sub.endpoint).host, why }));
  if (st >= 300) console.error("aviso recusado", st, new URL(sub.endpoint).host, why);
  if (st === 404 || st === 410) await env.DB.prepare("DELETE FROM push_subs WHERE id=?").bind(sub.id).run();
  else if (st >= 200 && st < 300) await env.DB.prepare("UPDATE push_subs SET last_ok=?, fails=0 WHERE id=?").bind(Date.now(), sub.id).run();
  else await env.DB.prepare("UPDATE push_subs SET fails=fails+1 WHERE id=?").bind(sub.id).run();
  return st;
}
// horário da Bahia (UTC−3, sem horário de verão)
function bahia(ms) { const d = new Date(ms - 3 * 3600 * 1000).toISOString(); return { date: d.slice(0, 10), hm: d.slice(11, 16), h: Number(d.slice(11, 13)) }; }
const EV_LBL = { medicao: "📏 Medição", instalacao: "🔧 Instalação", entrega: "🚚 Entrega", manutencao: "🛠️ Manutenção", visita: "👋 Visita", outro: "📌 Compromisso" };
function evWho(e) { return String(e.client_name || e.title || "").slice(0, 80); }
// roda a cada 5 minutos: aviso antes do compromisso + resumo do dia de manhã
async function pushTick(env, now) {
  await pushTables(env);
  now = now || Date.now();
  const B = bahia(now), tom = bahia(now + 864e5).date;
  const subs = (await env.DB.prepare("SELECT s.* FROM push_subs s JOIN users u ON u.id=s.user_id WHERE u.active=1 AND EXISTS (SELECT 1 FROM sessions x WHERE x.user_id=s.user_id AND x.expires_at>?)").bind(now).all()).results || [];
  if (!subs.length) return { sent: 0 };
  const evs = (await env.DB.prepare("SELECT id,kind,title,client_name,address,date,time,assigned_to FROM events WHERE deleted=0 AND status IN ('agendado','confirmado') AND date IN (?,?)").bind(B.date, tom).all()).results || [];
  const origin = (await env.DB.prepare("SELECT v FROM wa_config WHERE k='push_origin'").first() || {}).v;
  const mine = (s, e) => s.scope === "all" || !e.assigned_to || e.assigned_to === s.user_id;
  let sent = 0;
  const once = async (k, fn) => { const r = await env.DB.prepare("INSERT OR IGNORE INTO push_sent(k,at) VALUES(?,?)").bind(k, now).run(); if (r.meta && r.meta.changes) { await fn(); sent++; } };
  for (const s of subs) {
    if (s.fails > 20) continue;
    if (s.lead > 0) for (const e of evs) {
      if (!e.time || !/^\d\d:\d\d$/.test(e.time) || !mine(s, e)) continue;
      const start = Date.parse(e.date + "T" + e.time + ":00-03:00"), from = start - s.lead * 60000;
      if (now < from || now >= start + 5 * 60000) continue; // até 5 min depois (o relógio roda de 5 em 5)
      const min = Math.round((start - now) / 60000);
      await once("L:" + s.id + ":" + e.id + ":" + e.date + "T" + e.time + ":" + s.lead, () => pushSend(env, s, {
        title: (EV_LBL[e.kind] || EV_LBL.outro) + " às " + e.time, body: [evWho(e), String(e.address || "").slice(0, 120)].filter(Boolean).join(" · ") + (min >= 60 ? " — em " + Math.round(min / 60) + (Math.round(min / 60) > 1 ? " horas" : " hora") : min >= 1 ? " — em " + min + " min" : " — agora"),
        tag: "ev-" + e.id, url: "/#/agenda" }, origin));
    }
    if (s.morning && B.h >= 7 && B.h < 12) {
      const today = evs.filter(e => e.date === B.date && mine(s, e)).sort((a, b) => String(a.time || "99").localeCompare(String(b.time || "99")));
      await once("M:" + s.id + ":" + B.date, async () => { if (today.length) await pushSend(env, s, {
        title: "📅 Hoje: " + today.length + (today.length > 1 ? " compromissos" : " compromisso"),
        body: today.slice(0, 6).map(e => (e.time || "dia todo") + " " + (EV_LBL[e.kind] || EV_LBL.outro).replace(/^\S+ /, "") + (evWho(e) ? " · " + evWho(e) : "")).join("\n") + (today.length > 6 ? "\n+ " + (today.length - 6) + " outros" : ""),
        tag: "dia-" + B.date, url: "/#/agenda" }, origin); });
    }
  }
  await env.DB.prepare("DELETE FROM push_sent WHERE at<?").bind(now - 3 * 864e5).run();
  return { sent };
}
function pushPrefs(b) {
  const lead = [0, 15, 30, 60, 120, 1440].includes(Number(b.lead)) ? Number(b.lead) : 60;
  return { lead, morning: b.morning === false ? 0 : 1, scope: b.scope === "all" ? "all" : "mine" };
}
async function pushApi(p, m, req, env, url, user) {
  requireUser(user);
  await pushTables(env);
  const b = m === "POST" ? await body(req) : {};
  if (p === "/api/push/key" && m === "GET") return json({ key: (await vapidKeys(env)).pub });
  const ep = str(b.endpoint, 1000, true, "endereço do aparelho");
  if (p === "/api/push/sub" && m === "POST") {
    if (!pushHostOk(env, ep)) throw new HttpError(400, "Este navegador usa um serviço de avisos desconhecido.");
    const k = b.keys || {}, pk = b64uDec(k.p256dh), au = b64uDec(k.auth);
    if (pk.length !== 65 || pk[0] !== 4 || au.length !== 16) throw new HttpError(400, "Inscrição inválida");
    const pr = pushPrefs(b), now = Date.now();
    await env.DB.prepare("INSERT INTO push_subs(id,user_id,endpoint,p256dh,auth,lead,morning,scope,created_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth,lead=excluded.lead,morning=excluded.morning,scope=excluded.scope,fails=0")
      .bind(crypto.randomUUID(), user.id, ep, b64u(pk), b64u(au), pr.lead, pr.morning, pr.scope, now).run();
    await env.DB.prepare("DELETE FROM push_subs WHERE user_id=? AND id NOT IN (SELECT id FROM push_subs WHERE user_id=? ORDER BY created_at DESC LIMIT 10)").bind(user.id, user.id).run();
    await waSet(env, "push_origin", url.origin);
    let test = null;
    if (b.test) { const s = await env.DB.prepare("SELECT * FROM push_subs WHERE endpoint=?").bind(ep).first(); test = await pushSend(env, s, { title: "✅ Avisos da agenda ligados", body: "Este aparelho vai receber os lembretes da agenda do Oásis Assist.", tag: "teste", url: "/#/agenda" }, url.origin); }
    return json({ ok: true, ...pr, test });
  }
  if (p === "/api/push/state" && m === "POST") {
    const s = await env.DB.prepare("SELECT lead,morning,scope,user_id FROM push_subs WHERE endpoint=?").bind(ep).first();
    return json(s && s.user_id === user.id ? { on: true, lead: s.lead, morning: !!s.morning, scope: s.scope } : { on: false });
  }
  if (p === "/api/push/unsub" && m === "POST") {
    await env.DB.prepare("DELETE FROM push_subs WHERE endpoint=? AND user_id=?").bind(ep, user.id).run();
    return json({ ok: true });
  }
  throw new HttpError(404, "Não encontrado");
}

// ---------- rotas ----------
async function api(req, env, url) {
  const p = url.pathname, m = req.method;
  if (m !== "GET" && m !== "HEAD") {
    if (req.headers.get("x-oasis") !== "1") throw new HttpError(403, "Requisição recusada");
    const origin = req.headers.get("origin");
    if (origin && origin !== url.origin) throw new HttpError(403, "Origem não permitida");
  }
  const ip = req.headers.get("cf-connecting-ip") || "local";
  const user = await currentUser(req, env);

  if (p === "/api/status" && m === "GET") {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first("n");
    return json({ setup_needed: n === 0, setup_enabled: !!env.SETUP_CODE, user: user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null });
  }

  if (p === "/api/setup" && m === "POST") {
    const b = await body(req);
    await rateLimit(env, "setup:" + ip, 10, 15 * 60e3);
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first("n");
    if (n > 0) throw new HttpError(403, "O sistema já foi configurado. Entre com sua conta.");
    if (!env.SETUP_CODE || !safeEq(String(b.code || ""), env.SETUP_CODE)) throw new HttpError(403, "Código de configuração incorreto");
    const name = str(b.name, 100, true, "nome"), em = email(b.email), pw = password(b.password);
    const salt = b64u(rand(16)), id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO users(id,email,name,pass_hash,salt,role,active,created_at) VALUES(?,?,?,?,?,'owner',1,?)").bind(id, em, name, await pbkdf2(pw, salt), salt, Date.now()).run();
    const token = await createSession(env, id);
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token, SESSION_DAYS * 86400) });
  }

  if (p === "/api/login" && m === "POST") {
    const b = await body(req);
    const em = email(b.email);
    await rateLimit(env, "ip:" + ip, 20, 15 * 60e3);
    await rateLimit(env, "em:" + em, 8, 15 * 60e3);
    const u = await env.DB.prepare("SELECT id,pass_hash,salt,active FROM users WHERE email=?").bind(em).first();
    const pw = typeof b.password === "string" ? b.password.slice(0, 200) : "";
    const h = await pbkdf2(pw, u ? u.salt : "AAAAAAAAAAAAAAAAAAAAAA");
    if (!u || !safeEq(h, u.pass_hash) || !u.active) {
      if (u) await audit(env, { id: u.id, name: em }, "senha errada", "login", null, "Tentativa de entrar com senha errada (" + em + ")", ip);
      throw new HttpError(401, "E-mail ou senha incorretos");
    }
    await clearLimit(env, "em:" + em);
    await audit(env, await env.DB.prepare("SELECT id,name,email FROM users WHERE id=?").bind(u.id).first(), "entrou", "login", null, "Entrou no app" + (req.headers.get("user-agent") ? " · " + uaShort(req.headers.get("user-agent")) : ""), ip);
    await env.DB.prepare("DELETE FROM sessions WHERE expires_at<?").bind(Date.now()).run();
    const token = await createSession(env, u.id);
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token, SESSION_DAYS * 86400) });
  }

  if (p === "/api/register" && m === "POST") {
    const b = await body(req);
    await rateLimit(env, "reg:" + ip, 10, 15 * 60e3);
    const code = str(b.invite, 100, true, "código do convite");
    const inv = await env.DB.prepare("SELECT * FROM invites WHERE code_hash=?").bind(await sha256(code)).first();
    if (!inv || inv.used_at || inv.expires_at < Date.now()) throw new HttpError(403, "Convite inválido, expirado ou já usado");
    const name = str(b.name, 100, true, "nome"), em = email(b.email), pw = password(b.password);
    if (await env.DB.prepare("SELECT 1 FROM users WHERE email=?").bind(em).first()) throw new HttpError(409, "Já existe uma conta com este e-mail");
    const salt = b64u(rand(16)), id = crypto.randomUUID(), now = Date.now();
    const r = await env.DB.prepare("UPDATE invites SET used_at=?,used_by=? WHERE code_hash=? AND used_at IS NULL").bind(now, id, inv.code_hash).run();
    if (!r.meta.changes) throw new HttpError(403, "Convite já usado");
    await env.DB.prepare("INSERT INTO users(id,email,name,pass_hash,salt,role,active,created_at) VALUES(?,?,?,?,?,?,1,?)").bind(id, em, name, await pbkdf2(pw, salt), salt, inv.role, now).run();
    await audit(env, { id, name }, "criou a conta", "users", id, name + " entrou na equipe pelo convite (" + (inv.role === "owner" ? "administrador" : "membro") + ")", ip);
    const token = await createSession(env, id);
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token, SESSION_DAYS * 86400) });
  }

  if (p === "/api/logout" && m === "POST") {
    if (user) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(user.tokenHash).run();
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
  }

  // ----- daqui para baixo: precisa estar logado -----
  requireUser(user);

  if (p === "/api/me" && m === "GET") return json({ id: user.id, name: user.name, email: user.email, role: user.role });

  /* aparelhos conectados e "sair de todos os aparelhos" (ex.: celular perdido ou roubado) */
  if (p === "/api/sessions" && m === "GET") {
    const r = await env.DB.prepare("SELECT COUNT(*) n FROM sessions WHERE user_id=? AND expires_at>?").bind(user.id, Date.now()).first();
    return json({ count: r ? r.n : 0 });
  }
  if (p === "/api/logout-all" && m === "POST") {
    await rateLimit(env, "lo:" + user.id, 10, 15 * 60e3);
    const r = await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(user.id).run();
    await pushTables(env); await env.DB.prepare("DELETE FROM push_subs WHERE user_id=?").bind(user.id).run();
    await audit(env, user, "saiu de todos os aparelhos", "users", user.id, "Desconectou " + (r.meta.changes || 0) + " aparelho(s), incluindo este", ip);
    return json({ ok: true, count: r.meta.changes || 0 }, 200, { "Set-Cookie": sessionCookie("", 0) });
  }

  if (p === "/api/password" && m === "POST") {
    const b = await body(req);
    await rateLimit(env, "pw:" + user.id, 8, 15 * 60e3);
    const u = await env.DB.prepare("SELECT pass_hash,salt FROM users WHERE id=?").bind(user.id).first();
    if (!safeEq(await pbkdf2(String(b.old || "").slice(0, 200), u.salt), u.pass_hash)) throw new HttpError(401, "Senha atual incorreta");
    const pw = password(b.new), salt = b64u(rand(16));
    await env.DB.prepare("UPDATE users SET pass_hash=?,salt=? WHERE id=?").bind(await pbkdf2(pw, salt), salt, user.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND token_hash<>?").bind(user.id, user.tokenHash).run();
    await audit(env, user, "trocou a senha", "users", user.id, "Trocou a própria senha (saiu dos outros aparelhos)", ip);
    return json({ ok: true });
  }

  if (p === "/api/sync" && m === "GET") {
    const since = Math.max(0, Number(url.searchParams.get("since")) || 0);
    const now = Date.now();
    const [c, q, s, u, e, pg] = await env.DB.batch([
      env.DB.prepare("SELECT * FROM clients WHERE updated_at>? ORDER BY updated_at").bind(since),
      env.DB.prepare("SELECT * FROM quotes WHERE updated_at>? ORDER BY updated_at").bind(since),
      env.DB.prepare("SELECT * FROM settings WHERE updated_at>?").bind(since),
      env.DB.prepare("SELECT id,name FROM users"),
      env.DB.prepare("SELECT * FROM events WHERE updated_at>? ORDER BY updated_at").bind(since),
      env.DB.prepare("SELECT * FROM payments WHERE updated_at>? ORDER BY updated_at").bind(since),
    ]);
    return json({ now, clients: c.results, quotes: q.results, settings: s.results, users: u.results, events: e.results, payments: pg.results });
  }

  let mm;
  if ((mm = p.match(/^\/api\/clients\/([^/]+)$/))) {
    const id = uuid(mm[1]);
    if (m === "PUT") {
      const b = await body(req);
      const f = cleanClient(b);
      const exists = await env.DB.prepare("SELECT 1 FROM clients WHERE id=?").bind(id).first();
      if (!exists && f.phone_digits && !b.allow_duplicate) {
        const dup = await env.DB.prepare("SELECT * FROM clients WHERE phone_digits=? AND deleted=0 AND id<>? LIMIT 1").bind(f.phone_digits, id).first();
        if (dup) throw new HttpError(409, `Já existe um cliente com este telefone: ${dup.name}`, { duplicate: dup });
      }
      return json(await upsert(env, "clients", id, f, Number(b.base_version), user));
    }
    if (m === "DELETE") { requireOwner(user); const b = await body(req); return json(await softDelete(env, "clients", id, Number(b.base_version), user)); }
  }

  if ((mm = p.match(/^\/api\/quotes\/([^/]+)$/))) {
    const id = uuid(mm[1]);
    if (m === "PUT") {
      const b = await body(req);
      const f = cleanQuote(b);
      if (f.client_id && !(await env.DB.prepare("SELECT 1 FROM clients WHERE id=?").bind(f.client_id).first())) f.client_id = null;
      return json(await upsert(env, "quotes", id, f, Number(b.base_version), user, { col: "number", expr: "(SELECT COALESCE(MAX(number),0)+1 FROM quotes)" }));
    }
    if (m === "DELETE") { requireOwner(user); const b = await body(req); return json(await softDelete(env, "quotes", id, Number(b.base_version), user)); }
  }

  if ((mm = p.match(/^\/api\/events\/([^/]+)$/))) {
    const id = uuid(mm[1]);
    if (m === "PUT") {
      const b = await body(req);
      const f = cleanEvent(b);
      if (f.client_id && !(await env.DB.prepare("SELECT 1 FROM clients WHERE id=?").bind(f.client_id).first())) f.client_id = null;
      if (f.quote_id && !(await env.DB.prepare("SELECT 1 FROM quotes WHERE id=?").bind(f.quote_id).first())) f.quote_id = null;
      return json(await upsert(env, "events", id, f, Number(b.base_version), user));
    }
    if (m === "DELETE") { requireOwner(user); const b = await body(req); return json(await softDelete(env, "events", id, Number(b.base_version), user)); }
  }

  if (p.startsWith("/api/push/")) return pushApi(p, m, req, env, url, user);
  if (p === "/api/ai/interpret" && m === "POST") {
    const b = await body(req);
    const text = str(b.text, 3000, true, "mensagem");
    if (!env.AI) throw new HttpError(503, "A IA não está ativada neste servidor.");
    await rateLimit(env, "ai:" + user.id, 60, 60 * 60 * 1000);
    let extra = [], hidden = [];
    try {
      const st = await env.DB.prepare("SELECT value FROM settings WHERE k='pricing'").first();
      const v = st ? JSON.parse(st.value) : null;
      if (v && Array.isArray(v.cxc)) extra = v.cxc.filter(x => !x.off).slice(0, 40).map(x => ({ nome: String(x.nome).slice(0, 80), kw: Array.isArray(x.kw) ? x.kw.slice(0, 7).map(k => String(k).slice(0, 60)) : [] }));
      if (v && Array.isArray(v.cxh)) hidden = v.cxh;
    } catch { /* sem serviços extras */ }
    let r;
    try {
      r = await env.AI.run(AI_MODEL, { messages: [{ role: "system", content: aiSystemPrompt(extra, hidden) }, { role: "user", content: 'Mensagem do cliente:\n"""\n' + text.replace(/"""/g, '"') + '\n"""' }], max_tokens: 700, temperature: 0.1 });
    } catch (e) { throw new HttpError(502, "A IA não respondeu agora. Tente de novo ou use sem IA."); }
    const out = cleanAiOutput(r && r.response !== undefined ? r.response : r);
    if (!out.itens.length && !out.duvidas.length) throw new HttpError(502, "A IA não conseguiu entender esta mensagem.");
    return json(out);
  }

  // serviços livres para o PDF: a IA só organiza o texto em linhas (descrição, quantidade, valor informado)
  if (p === "/api/ai/lines" && m === "POST") {
    const b = await body(req);
    const text = str(b.text, 3000, true, "texto");
    if (!env.AI) throw new HttpError(503, "A IA não está ativada neste servidor.");
    await rateLimit(env, "ai:" + user.id, 60, 60 * 60 * 1000);
    let r;
    try {
      r = await env.AI.run(AI_MODEL, { messages: [{ role: "system", content: AI_LINES_PROMPT }, { role: "user", content: 'Texto:\n"""\n' + text.replace(/"""/g, '"') + '\n"""' }], max_tokens: 1200, temperature: 0.1 });
    } catch (e) { throw new HttpError(502, "A IA não respondeu agora. Tente de novo ou use sem IA."); }
    const raw = r && r.response !== undefined ? r.response : r, out = cleanAiLines(raw), doc = cleanAiDoc(raw);
    if (!out.length && !Object.values(doc).some(Boolean)) throw new HttpError(502, "A IA não encontrou serviços nem dados neste texto.");
    return json({ linhas: out, doc });
  }

  if ((mm = p.match(/^\/api\/payments\/([^/]+)$/))) {
    const id = uuid(mm[1]);
    if (m === "PUT") {
      const b = await body(req);
      const f = cleanPayment(b);
      if (f.client_id && !(await env.DB.prepare("SELECT 1 FROM clients WHERE id=?").bind(f.client_id).first())) f.client_id = null;
      if (f.quote_id && !(await env.DB.prepare("SELECT 1 FROM quotes WHERE id=?").bind(f.quote_id).first())) f.quote_id = null;
      return json(await upsert(env, "payments", id, f, Number(b.base_version), user, { col: "number", expr: "(SELECT COALESCE(MAX(number),0)+1 FROM payments)" }));
    }
    if (m === "DELETE") { requireOwner(user); const b = await body(req); return json(await softDelete(env, "payments", id, Number(b.base_version), user)); }
  }


  // ---------- WhatsApp ----------
  if (p === "/api/wa/config") {
    requireOwner(user);
    if (m === "POST") {
      const b = await body(req);
      if (b.action === "create" || b.action === "rotate") await waSet(env, "token", b64u(rand(24)));
      else if (b.action === "disconnect") { for (const k of ["token", "app_secret", "es_token", "phone_id", "waba_id", "phone_display", "phone_name", "es_at", "sync_at", "es_mode"]) await waSet(env, k, null); }
      else if (b.app_secret !== undefined) {
        const sec = str(b.app_secret, 200, false, "App Secret");
        if (sec && !/^[A-Za-z0-9]{16,128}$/.test(sec)) throw new HttpError(400, "App Secret inválido: copie só as letras e números do painel da Meta");
        await waSet(env, "app_secret", sec || null);
      } else throw new HttpError(400, "Ação inválida");
    }
    return json(await waCfgJson(env, url));
  }
  if (p === "/api/wa/es") {
    requireOwner(user);
    if (m !== "POST") throw new HttpError(405, "Método não permitido");
    const b = await body(req), c = await waCfg(env);
    if (b.action === "settings") {
      const app = digits(String(b.app_id || "")), conf = digits(String(b.config_id || ""));
      if (app.length < 8 || app.length > 25) throw new HttpError(400, "ID do aplicativo inválido (só números)");
      if (conf.length < 8 || conf.length > 25) throw new HttpError(400, "ID da configuração inválido (só números)");
      await waSet(env, "es_app_id", app); await waSet(env, "es_config_id", conf);
      await audit(env, user, "alterou", "whatsapp", "es", "configuração da coexistência");
    } else if (b.action === "finish") {
      if (!c.token) throw new HttpError(400, "Gere primeiro o endereço do webhook");
      if (!c.app_secret) throw new HttpError(400, "Salve primeiro a chave secreta do app (App Secret)");
      if (!c.es_app_id) throw new HttpError(400, "Salve primeiro o ID do aplicativo e o ID da configuração");
      const code = String(b.code || "");
      if (!/^[A-Za-z0-9_\-.#]{10,2000}$/.test(code)) throw new HttpError(400, "Código da Meta inválido. Tente conectar de novo.");
      const idOk = v => /^\d{5,25}$/.test(String(v || ""));
      let phoneId = idOk(b.phone_number_id) ? String(b.phone_number_id) : "", wabaId = idOk(b.waba_id) ? String(b.waba_id) : "";
      const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
      // 1) troca o código por um token (o App Secret nunca sai do servidor)
      const tk = await graphReq(G + "/oauth/access_token?" + new URLSearchParams({ client_id: c.es_app_id, client_secret: c.app_secret, code }), "GET");
      if (!tk.access_token) throw new HttpError(502, "A Meta não devolveu o acesso. Tente conectar de novo.");
      const tok = String(tk.access_token);
      // 2) se a janela da Meta não informou a conta, descobre pelo próprio token
      if (!wabaId) {
        const dbg = await graphReq(G + "/debug_token?" + new URLSearchParams({ input_token: tok }), "GET", c.es_app_id + "|" + c.app_secret);
        const gs = (dbg.data && dbg.data.granular_scopes) || [];
        const sc = gs.find(x => x.scope === "whatsapp_business_management") || gs.find(x => x.scope === "whatsapp_business_messaging");
        if (sc && sc.target_ids && idOk(sc.target_ids[0])) wabaId = String(sc.target_ids[0]);
      }
      if (!wabaId) throw new HttpError(502, "Não foi possível identificar a conta do WhatsApp. Tente conectar de novo.");
      if (!phoneId) {
        const pn = await graphReq(G + "/" + wabaId + "/phone_numbers?fields=id,display_phone_number,verified_name", "GET", tok);
        const first = (pn.data || [])[0]; if (first && idOk(first.id)) phoneId = String(first.id);
      }
      if (!phoneId) throw new HttpError(502, "Não foi possível identificar o número. Tente conectar de novo.");
      const info = await graphReq(G + "/" + phoneId + "?fields=display_phone_number,verified_name", "GET", tok).catch(() => ({}));
      // 3) liga os avisos (webhook) desta conta ao nosso app
      await graphReq(G + "/" + wabaId + "/subscribed_apps", "POST", tok);
      await waSet(env, "es_token", tok); await waSet(env, "phone_id", phoneId); await waSet(env, "waba_id", wabaId);
      await waSet(env, "phone_display", String(info.display_phone_number || "").slice(0, 40));
      await waSet(env, "phone_name", String(info.verified_name || "").slice(0, 120));
      await waSet(env, "es_at", Date.now()); await waSet(env, "es_mode", "coex"); await waSet(env, "registered_at", null);
      // 4) pede os contatos e o histórico do app (a Meta só aceita nas primeiras 24 horas)
      const sync = await waSyncReq(env, G, phoneId, tok);
      await audit(env, user, "conectou", "whatsapp", phoneId, "número da loja no modo coexistência" + (info.display_phone_number ? " (" + info.display_phone_number + ")" : ""));
      const out = await waCfgJson(env, url); out.sync = sync; return json(out);
    } else if (b.action === "manual") {
      const idOk = v => /^\d{5,25}$/.test(String(v || "").trim());
      if (!idOk(b.phone_number_id)) throw new HttpError(400, "Phone Number ID inválido (só números)");
      if (!idOk(b.waba_id)) throw new HttpError(400, "ID da conta do WhatsApp (WABA) inválido (só números)");
      const tok = String(b.token || "").trim();
      if (!/^[A-Za-z0-9]{30,800}$/.test(tok)) throw new HttpError(400, "Chave de acesso inválida: copie só a chave, sem espaços");
      const phoneId = String(b.phone_number_id).trim(), wabaId = String(b.waba_id).trim();
      const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
      const info = await graphReq(G + "/" + phoneId + "?fields=display_phone_number,verified_name", "GET", tok);
      await graphReq(G + "/" + wabaId + "/subscribed_apps", "POST", tok);
      await waSet(env, "es_token", tok); await waSet(env, "phone_id", phoneId); await waSet(env, "waba_id", wabaId);
      await waSet(env, "phone_display", String(info.display_phone_number || "").slice(0, 40));
      await waSet(env, "phone_name", String(info.verified_name || "").slice(0, 120));
      await waSet(env, "es_at", Date.now()); await waSet(env, "es_mode", "manual"); await waSet(env, "sync_at", null);
      await audit(env, user, "conectou", "whatsapp", phoneId, "número pela chave de acesso" + (info.display_phone_number ? " (" + info.display_phone_number + ")" : ""));
    } else if (b.action === "register") {
      // só para número ligado pela chave (ex.: número de teste). Nunca no número da coexistência.
      if (!c.phone_id || !c.es_token || c.es_mode !== "manual") throw new HttpError(400, "Registrar só vale para número ligado pela chave de acesso");
      const pin = String(b.pin || "").trim();
      if (!/^\d{6}$/.test(pin)) throw new HttpError(400, "O PIN precisa ter 6 números");
      const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
      await graphReq(G + "/" + c.phone_id + "/register", "POST", c.es_token, { messaging_product: "whatsapp", pin });
      await waSet(env, "registered_at", Date.now());
      await audit(env, user, "alterou", "whatsapp", c.phone_id, "registrou o número na API do WhatsApp" + (c.phone_display ? " (" + c.phone_display + ")" : ""));
    } else if (b.action === "sync") {
      if (!c.phone_id || !c.es_token) throw new HttpError(400, "Nenhum número conectado");
      const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
      const out = await waCfgJson(env, url); out.sync = await waSyncReq(env, G, c.phone_id, c.es_token); return json(out);
    } else if (b.action === "unlink") {
      for (const k of ["es_token", "phone_id", "waba_id", "phone_display", "phone_name", "es_at", "sync_at", "es_mode", "registered_at"]) await waSet(env, k, null);
      await audit(env, user, "desconectou", "whatsapp", c.phone_id || "", "número da loja (coexistência)");
    } else throw new HttpError(400, "Ação inválida");
    return json(await waCfgJson(env, url));
  }
  if (p === "/api/wa/threads" && m === "GET") {
    requireUser(user);
    const c = await waCfg(env);
    const r = await env.DB.prepare(`SELECT t.phone,t.name,t.client_id,t.last_ts,t.last_dir,t.last_body,t.last_in_ts,t.last_out_ts,t.done_ts,t.unread,wc.name AS saved_name,cl.name AS client_name
      FROM wa_threads t LEFT JOIN wa_contacts wc ON wc.phone=t.phone LEFT JOIN clients cl ON cl.id=t.client_id AND cl.deleted=0 ORDER BY t.last_ts DESC LIMIT 500`).all();
    return json({ connected: !!c.token, can_send: !!(c.phone_id && c.es_token), last_event: c.last_event ? Number(c.last_event.split("|")[0]) : null, threads: r.results || [] });
  }
  if ((mm = p.match(/^\/api\/wa\/media\/([A-Za-z0-9._=:+\/-]{6,200})$/)) && m === "GET") {
    // mostra a foto buscando na Meta na hora (a imagem não é guardada no banco)
    requireUser(user);
    await waMediaTable(env);
    const row = await env.DB.prepare("SELECT md.media_id,md.mime,w.type,w.body FROM wa_media md JOIN wa_msgs w ON w.id=md.msg_id WHERE md.msg_id=?").bind(decodeURIComponent(mm[1])).first();
    if (!row) throw new HttpError(404, "Arquivo não encontrado");
    const c = await waCfg(env);
    if (!c.es_token) throw new HttpError(409, "Para ver fotos, ligue o número em Ajustes → WhatsApp");
    const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
    let info;
    try { info = await graphReq(G + "/" + row.media_id, "GET", c.es_token); }
    catch { throw new HttpError(410, "O arquivo não está mais disponível na Meta (ela guarda cerca de 30 dias)"); }
    let mu; try { mu = new URL(String(info.url || "")); } catch { throw new HttpError(502, "A Meta não devolveu o arquivo"); }
    const okHost = /(^|\.)(fbsbx\.com|facebook\.com|fbcdn\.net|whatsapp\.net)$/.test(mu.hostname) || (env.GRAPH_BASE && mu.origin === new URL(env.GRAPH_BASE).origin);
    if (!okHost || (mu.protocol !== "https:" && !env.GRAPH_BASE)) throw new HttpError(502, "Endereço da foto inesperado");
    const mime = String(info.mime_type || row.mime || "").split(";")[0].trim().toLowerCase();
    const kind = row.type === "sticker" ? "image" : row.type === "voice" ? "audio" : row.type;
    const okMime = { image: /^image\/(jpeg|png|webp|gif)$/, audio: /^audio\/(ogg|mpeg|mp4|aac|amr|opus|webm)$/, video: /^video\/(mp4|3gpp|quicktime|webm)$/ }[kind];
    if (kind !== "document" && (!okMime || !okMime.test(mime))) throw new HttpError(415, "Formato não suportado aqui. Veja no celular da loja.");
    if (Number(info.file_size) > 100 * 1024 * 1024) throw new HttpError(413, "Arquivo grande demais para abrir aqui");
    // documento: PDF abre no navegador (isolado); outros tipos baixam como arquivo
    const isPdf = kind === "document" && mime === "application/pdf";
    const outMime = kind === "document" ? (isPdf ? "application/pdf" : "application/octet-stream") : mime;
    const fname = kind === "document" ? (String(row.body || "").replace(/^📄 /, "").replace(/[^\w .()\-À-ÿ]/g, "_").trim().slice(0, 120) || "documento") : "";
    const disp = kind === "document" && !isPdf ? "attachment; filename*=UTF-8''" + encodeURIComponent(fname) : "inline" + (fname ? "; filename*=UTF-8''" + encodeURIComponent(fname) : "");
    let r;
    try { r = await fetch(mu.toString(), { headers: { Authorization: "Bearer " + c.es_token }, redirect: "follow", signal: AbortSignal.timeout(20000) }); }
    catch { throw new HttpError(502, "Não foi possível baixar a foto agora"); }
    if (!r.ok || !r.body) throw new HttpError(410, "O arquivo não está mais disponível na Meta");
    const h = { "Content-Type": outMime, "Cache-Control": "private, max-age=3600", "Content-Disposition": disp };
    // PDF: sem "sandbox" (o leitor de PDF do navegador não abre com ele); demais: totalmente isolados
    return new Response(r.body, { headers: { ...h, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": isPdf ? "frame-ancestors 'none'" : "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin", "Referrer-Policy": "no-referrer" } });
  }
  if (p === "/api/wa/pulse" && m === "GET") {
    // leve: só diz se algo mudou (mensagem nova, enviada ou conversa resolvida), para a tela atualizar sozinha
    requireUser(user);
    const r = await env.DB.prepare("SELECT MAX(last_ts) a, MAX(done_ts) b, COUNT(*) n, (SELECT v FROM wa_config WHERE k='last_event') e FROM wa_threads").first();
    return json({ sig: [r && r.a || 0, r && r.b || 0, r && r.n || 0, String(r && r.e || "").split("|")[0]].join(".") });
  }
  if ((mm = p.match(/^\/api\/wa\/threads\/(\d+)$/)) && m === "GET") {
    requireUser(user);
    const ph = waPhoneParam(mm[1]);
    const after = Math.max(0, Math.floor(Number(url.searchParams.get("after")) || 0));
    await waMediaTable(env);
    const r = after
      ? await env.DB.prepare("SELECT m.id,m.dir,m.type,m.body,m.ts,(md.msg_id IS NOT NULL) AS media FROM wa_msgs m LEFT JOIN wa_media md ON md.msg_id=m.id WHERE m.phone=? AND m.ts>=? ORDER BY m.ts LIMIT 300").bind(ph, after).all()
      : await env.DB.prepare("SELECT m.id,m.dir,m.type,m.body,m.ts,(md.msg_id IS NOT NULL) AS media FROM (SELECT * FROM wa_msgs WHERE phone=? ORDER BY ts DESC LIMIT 300) m LEFT JOIN wa_media md ON md.msg_id=m.id ORDER BY m.ts").bind(ph).all();
    return json({ messages: r.results || [] });
  }
  // ---------- Modelos de mensagem (templates) ----------
  if (p === "/api/wa/templates") {
    requireUser(user);
    const c = await waCfg(env);
    if (!c.waba_id || !c.es_token) throw new HttpError(400, "Ligue primeiro o número do WhatsApp (Ajustes → WhatsApp)");
    const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
    if (m === "GET") {
      const r = await graphReq(G + "/" + c.waba_id + "/message_templates?" + new URLSearchParams({ fields: "name,language,status,category,components,rejected_reason", limit: "100" }), "GET", c.es_token);
      const list = (r.data || []).map(t => {
        const comps = t.components || [], bodyC = comps.find(x => x.type === "BODY") || {}, head = comps.find(x => x.type === "HEADER") || null;
        const text = String(bodyC.text || "");
        const vars = Math.max(0, ...[...text.matchAll(/\{\{(\d+)\}\}/g)].map(x => Number(x[1])));
        const hText = head && (head.format || "TEXT") === "TEXT" ? String(head.text || "") : "";
        return { name: t.name, language: t.language, status: t.status, category: t.category, body: text, vars, header: head ? (head.format || "TEXT") + (/\{\{/.test(hText) ? "_VAR" : "") : null, header_text: hText || null, rejected_reason: t.rejected_reason || null };
      });
      return json({ templates: list });
    }
    if (m === "POST") {
      requireOwner(user);
      const b = await body(req);
      const name = String(b.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 120);
      if (name.length < 3) throw new HttpError(400, "Dê um nome ao modelo (ex.: lembrete_parcela)");
      const category = ["UTILITY", "MARKETING"].includes(b.category) ? b.category : "UTILITY";
      const text = String(b.body || "").replace(/\r\n/g, "\n").trim();
      if (text.length < 5 || text.length > 1000) throw new HttpError(400, "O texto do modelo deve ter entre 5 e 1000 letras");
      const nums = [...text.matchAll(/\{\{(\d+)\}\}/g)].map(x => Number(x[1]));
      const vars = nums.length ? Math.max(...nums) : 0;
      for (let i = 1; i <= vars; i++) if (!nums.includes(i)) throw new HttpError(400, "As variáveis devem ser {{1}}, {{2}}, {{3}}… sem pular números");
      if (/^\s*\{\{|\}\}\s*$/.test(text)) throw new HttpError(400, "O texto não pode começar nem terminar com uma variável");
      const ex = (Array.isArray(b.examples) ? b.examples : []).map(x => String(x || "").trim().slice(0, 100));
      if (ex.length < vars || ex.slice(0, vars).some(x => !x)) throw new HttpError(400, "Preencha um exemplo para cada variável");
      const comp = { type: "BODY", text };
      if (vars) comp.example = { body_text: [ex.slice(0, vars)] };
      const r = await graphReq(G + "/" + c.waba_id + "/message_templates", "POST", c.es_token, { name, language: "pt_BR", category, components: [comp] });
      await audit(env, user, "criou modelo de mensagem", "whatsapp", name, name + " (" + (r.status || "enviado para aprovação") + ")");
      return json({ ok: true, name, status: r.status || "PENDING", id: r.id || null });
    }
    throw new HttpError(405, "Método não permitido");
  }
  if (p === "/api/wa/send-template" && m === "POST") {
    requireUser(user);
    const c = await waCfg(env);
    if (!c.phone_id || !c.es_token) throw new HttpError(400, "Ligue primeiro o número do WhatsApp (Ajustes → WhatsApp)");
    const b = await body(req);
    let ph = digits(String(b.phone || ""));
    if (ph.length === 10 || ph.length === 11) ph = "55" + ph;
    if (ph.length < 10 || ph.length > 15) throw new HttpError(400, "Número inválido: use DDD + número (ou o código do país)");
    const name = String(b.name || ""), lang = String(b.language || "");
    if (!/^[a-z0-9_]{1,512}$/.test(name) || !/^[A-Za-z_]{2,10}$/.test(lang)) throw new HttpError(400, "Escolha um modelo");
    const params = (Array.isArray(b.params) ? b.params : []).slice(0, 10).map(x => String(x || "").replace(/[\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, 300));
    if (params.some(x => !x)) throw new HttpError(400, "Preencha todos os campos do modelo");
    const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
    const tpl = { name, language: { code: lang } };
    if (params.length) tpl.components = [{ type: "body", parameters: params.map(t => ({ type: "text", text: t })) }];
    const r = await graphReq(G + "/" + c.phone_id + "/messages", "POST", c.es_token, { messaging_product: "whatsapp", recipient_type: "individual", to: ph, type: "template", template: tpl });
    const wa = waPhone((r.contacts && r.contacts[0] && r.contacts[0].wa_id) || ph) || ph;
    const preview = String(b.preview || ("Modelo: " + name)).slice(0, 2000);
    const id = String((r.messages && r.messages[0] && r.messages[0].id) || "out." + crypto.randomUUID()).slice(0, 200), now = Date.now();
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO wa_msgs(id,phone,dir,type,body,ts,created_at) VALUES(?,?,?,?,?,?,?)").bind(id, wa, "out", "template", preview, now, now),
      env.DB.prepare("INSERT INTO wa_threads(phone,updated_at) VALUES(?,?) ON CONFLICT(phone) DO NOTHING").bind(wa, now),
      env.DB.prepare("UPDATE wa_threads SET last_ts=?1,last_out_ts=?1,last_body=?2,last_dir='out',unread=0,updated_at=?1 WHERE phone=?3").bind(now, preview.slice(0, 300), wa)]);
    await audit(env, user, "enviou mensagem no WhatsApp", "whatsapp", wa, "modelo " + name + " para " + waFmt(wa));
    return json({ ok: true, id, phone: wa, ts: now });
  }
  if ((mm = p.match(/^\/api\/wa\/threads\/(\d+)\/send$/)) && m === "POST") {
    requireUser(user);
    const ph = waPhoneParam(mm[1]);
    const c = await waCfg(env);
    if (!c.phone_id || !c.es_token) throw new HttpError(400, "O envio pelo sistema ainda não está ligado (Ajustes → WhatsApp)");
    const b = await body(req);
    const text = String(b.text || "").replace(/\r\n/g, "\n").trim();
    if (!text) throw new HttpError(400, "Escreva a mensagem");
    if (text.length > 4000) throw new HttpError(400, "Mensagem muito longa (máximo 4000 letras)");
    const t = await env.DB.prepare("SELECT last_in_ts FROM wa_threads WHERE phone=?").bind(ph).first();
    if (!t) throw new HttpError(404, "Conversa não encontrada");
    if (!t.last_in_ts || Date.now() - t.last_in_ts > WA_WINDOW) throw new HttpError(400, "Já passaram 24 horas desde a última mensagem do cliente. Pela regra do WhatsApp, use o botão 'Responder no WhatsApp' (pelo celular).");
    const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
    const r = await graphReq(G + "/" + c.phone_id + "/messages", "POST", c.es_token, { messaging_product: "whatsapp", recipient_type: "individual", to: ph, type: "text", text: { body: text, preview_url: false } });
    const id = String((r.messages && r.messages[0] && r.messages[0].id) || "out." + crypto.randomUUID()).slice(0, 200), now = Date.now();
    await env.DB.prepare("INSERT OR IGNORE INTO wa_msgs(id,phone,dir,type,body,ts,created_at) VALUES(?,?,?,?,?,?,?)").bind(id, ph, "out", "text", text.slice(0, 4000), now, now).run();
    await env.DB.prepare(`UPDATE wa_threads SET last_ts=?1, last_out_ts=?1, last_body=?2, last_dir='out', unread=0, updated_at=?1 WHERE phone=?3`).bind(now, text.slice(0, 300), ph).run();
    await audit(env, user, "enviou mensagem no WhatsApp", "whatsapp", ph, "para " + waFmt(ph));
    return json({ ok: true, id, ts: now });
  }
  if ((mm = p.match(/^\/api\/wa\/threads\/(\d+)\/media$/)) && m === "POST") {
    // enviar foto, documento, vídeo ou áudio gravado (dentro da janela de 24 h)
    requireUser(user);
    const ph = waPhoneParam(mm[1]);
    const c = await waCfg(env);
    if (!c.phone_id || !c.es_token) throw new HttpError(400, "O envio pelo sistema ainda não está ligado (Ajustes → WhatsApp)");
    if (Number(req.headers.get("content-length") || 0) > WA_UP_MAX + 200000) throw new HttpError(413, "Arquivo grande demais (máximo 16 MB)");
    const t = await env.DB.prepare("SELECT last_in_ts FROM wa_threads WHERE phone=?").bind(ph).first();
    if (!t) throw new HttpError(404, "Conversa não encontrada");
    if (!t.last_in_ts || Date.now() - t.last_in_ts > WA_WINDOW) throw new HttpError(400, "Já passaram 24 horas desde a última mensagem do cliente. Pela regra do WhatsApp, só dá para mandar um modelo aprovado.");
    let fd; try { fd = await req.formData(); } catch { throw new HttpError(400, "Arquivo inválido"); }
    const file = fd.get("file");
    if (!file || typeof file === "string") throw new HttpError(400, "Escolha um arquivo");
    if (file.size > WA_UP_MAX) throw new HttpError(413, "Arquivo grande demais (máximo 16 MB)");
    const buf = new Uint8Array(await file.arrayBuffer());
    const kind = waSniff(buf, String(file.name || ""));
    if (!kind) throw new HttpError(415, "Tipo de arquivo não aceito. Envie foto (JPG/PNG), PDF, Word, Excel, vídeo MP4 ou áudio.");
    if (kind.type === "image" && buf.length > 5 * 1024 * 1024) throw new HttpError(413, "Foto grande demais para o WhatsApp (máximo 5 MB)");
    const caption = String(fd.get("caption") || "").replace(/\r\n/g, "\n").trim().slice(0, 1000);
    const fname = String(file.name || "arquivo").replace(/[^\w .()\-À-ÿ]/g, "_").trim().slice(0, 120) || "arquivo";
    const G = (env.GRAPH_BASE || "https://graph.facebook.com") + "/" + GRAPH_V;
    const up = new FormData();
    up.append("messaging_product", "whatsapp"); up.append("type", kind.mime);
    up.append("file", new Blob([buf], { type: kind.mime }), kind.type === "document" ? fname : "arquivo." + kind.ext);
    let upr; try { upr = await fetch(G + "/" + c.phone_id + "/media", { method: "POST", headers: { Authorization: "Bearer " + c.es_token }, body: up, signal: AbortSignal.timeout(60000) }); }
    catch { throw new HttpError(502, "Não foi possível enviar o arquivo para a Meta agora"); }
    const uj = await upr.json().catch(() => ({}));
    if (!upr.ok || !uj.id) throw new HttpError(502, "A Meta recusou o arquivo: " + String((uj.error && uj.error.message) || upr.status).replace(/[A-Za-z0-9]{40,}/g, "…").slice(0, 200));
    const obj = { id: String(uj.id) };
    if (caption && kind.type !== "audio") obj.caption = caption;
    if (kind.type === "document") obj.filename = fname;
    const r = await graphReq(G + "/" + c.phone_id + "/messages", "POST", c.es_token, { messaging_product: "whatsapp", recipient_type: "individual", to: ph, type: kind.type, [kind.type]: obj });
    const id = String((r.messages && r.messages[0] && r.messages[0].id) || "out." + crypto.randomUUID()).slice(0, 200), now = Date.now();
    const label = kind.type === "image" ? "📷 Foto" + (caption ? ": " + caption : "") : kind.type === "video" ? "🎥 Vídeo" + (caption ? ": " + caption : "") : kind.type === "audio" ? "🎤 Áudio" : "📄 " + fname;
    await waMediaTable(env);
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO wa_msgs(id,phone,dir,type,body,ts,created_at) VALUES(?,?,?,?,?,?,?)").bind(id, ph, "out", kind.type, label.slice(0, 4000), now, now),
      env.DB.prepare("INSERT OR IGNORE INTO wa_media(msg_id,media_id,mime,created_at) VALUES(?,?,?,?)").bind(id, obj.id, kind.mime, now),
      env.DB.prepare("UPDATE wa_threads SET last_ts=?1, last_out_ts=?1, last_body=?2, last_dir='out', unread=0, updated_at=?1 WHERE phone=?3").bind(now, label.slice(0, 300), ph)]);
    await audit(env, user, "enviou mensagem no WhatsApp", "whatsapp", ph, label.split(":")[0] + " para " + waFmt(ph));
    return json({ ok: true, id, ts: now, type: kind.type, body: label, media: 1 });
  }
  if ((mm = p.match(/^\/api\/wa\/threads\/(\d+)\/(done|reopen)$/)) && m === "POST") {
    requireUser(user);
    const ph = waPhoneParam(mm[1]);
    if (mm[2] === "done") await env.DB.prepare("UPDATE wa_threads SET done_ts=?,unread=0,updated_at=? WHERE phone=?").bind(Date.now(), Date.now(), ph).run();
    else await env.DB.batch([
      env.DB.prepare("UPDATE wa_threads SET done_ts=0,updated_at=? WHERE phone=?").bind(Date.now(), ph),
      env.DB.prepare("UPDATE wa_threads SET unread=(SELECT COUNT(*) FROM wa_msgs WHERE phone=?1 AND dir='in' AND ts>wa_threads.last_out_ts) WHERE phone=?1").bind(ph)]);
    return json({ ok: true });
  }
  if (p === "/api/settings/pricing" && m === "PUT") {
    requireOwner(user);
    const b = await body(req);
    const v = b.value;
    if (!v || typeof v !== "object" || !v.g || !v.p) throw new HttpError(400, "Tabela de preços inválida");
    for (const c of Object.keys(v.g)) for (const e of Object.keys(v.g[c])) num(v.g[c][e], "preço do vidro");
    for (const k of Object.keys(v.p)) num(v.p[k], "preço " + k);
    for (const k of Object.keys(v.cx || {})) if (v.cx[k] !== null) num(v.cx[k], "preço do catálogo");
    if (v.cxh !== undefined) {
      if (!Array.isArray(v.cxh) || v.cxh.some(x => !BUILTIN_IDS.includes(x))) throw new HttpError(400, "Lista de itens removidos inválida");
      v.cxh = [...new Set(v.cxh)];
    }
    if (v.cxc !== undefined) {
      if (!Array.isArray(v.cxc) || v.cxc.length > 150) throw new HttpError(400, "Lista de serviços inválida");
      const ids = new Set();
      v.cxc = v.cxc.map(x => {
        if (!x || typeof x !== "object" || typeof x.id !== "string" || !/^u_[a-z0-9]{4,24}$/.test(x.id) || ids.has(x.id)) throw new HttpError(400, "Serviço inválido");
        ids.add(x.id);
        const t = str(x.t, 4, true, "forma de cobrança");
        if (!["m2", "un", "srv"].includes(t)) throw new HttpError(400, "Forma de cobrança inválida");
        const kw = (Array.isArray(x.kw) ? x.kw : []).slice(0, 12).map(k => str(k, 60, false, "palavra-chave")).filter(Boolean);
        return { id: x.id, nome: str(x.nome, 80, true, "nome do serviço"), t, kw, acr: !!x.acr, off: !!x.off, g: "Serviços da equipe", ic: t === "srv" ? "ferragem" : "vidro", u: 1 };
      });
    }
    const value = JSON.stringify(v);
    if (value.length > 50 * 1024) throw new HttpError(413, "Tabela muito grande");
    const cur = await env.DB.prepare("SELECT * FROM settings WHERE k='pricing'").first();
    const base = Number(b.base_version) || 0, now = Date.now();
    if (!cur) {
      if (base !== 0) throw new HttpError(409, "A tabela de preços mudou. Atualize.", { conflict: true });
      await env.DB.prepare("INSERT INTO settings(k,value,version,updated_at,updated_by) VALUES('pricing',?,1,?,?)").bind(value, now, user.id).run();
      await env.DB.prepare("INSERT INTO price_history(user_id,user_name,field,old_value,new_value,at) VALUES(?,?,?,?,?,?)").bind(user.id, user.name, "tabela inicial", null, "cadastrada", now).run();
    } else {
      if (base !== cur.version) throw new HttpError(409, "A tabela de preços foi alterada em outro aparelho.", { conflict: true, current: cur });
      const r = await env.DB.prepare("UPDATE settings SET value=?,version=version+1,updated_at=?,updated_by=? WHERE k='pricing' AND version=?").bind(value, now, user.id, cur.version).run();
      if (!r.meta.changes) throw new HttpError(409, "A tabela de preços foi alterada em outro aparelho.", { conflict: true });
      const old = JSON.parse(cur.value), diffs = [];
      const walk = (a, b2, path) => {
        const keys = new Set([...Object.keys(a || {}), ...Object.keys(b2 || {})]);
        for (const k of keys) {
          const x = a ? a[k] : undefined, y = b2 ? b2[k] : undefined;
          if ((x && typeof x === "object") || (y && typeof y === "object")) walk(x, y, path + k + ".");
          else if (x !== y && path + k !== "v") diffs.push([path + k, x === undefined || x === null ? null : String(x), y === undefined || y === null ? null : String(y)]);
        }
      };
      walk(old, v, "");
      if (diffs.length) await env.DB.batch(diffs.slice(0, 200).map(d => env.DB.prepare("INSERT INTO price_history(user_id,user_name,field,old_value,new_value,at) VALUES(?,?,?,?,?,?)").bind(user.id, user.name, d[0], d[1], d[2], now)));
      if (diffs.length) await audit(env, user, "alterou preços", "pricing", null, diffs.length + (diffs.length === 1 ? " item da tabela de preços/serviços" : " itens da tabela de preços/serviços") + " (detalhes no Histórico de alterações de preço)");
    }
    return json(await env.DB.prepare("SELECT * FROM settings WHERE k='pricing'").first());
  }

  if (p === "/api/price-history" && m === "GET") {
    const r = await env.DB.prepare("SELECT field,old_value,new_value,user_name,at FROM price_history ORDER BY id DESC LIMIT 300").all();
    return json(r.results);
  }

  // ----- administração (só dono) -----
  if (p === "/api/audit" && m === "GET") {
    requireOwner(user);
    const before = Math.max(0, parseInt(url.searchParams.get("before") || "0", 10) || 0);
    const uid = url.searchParams.get("user") || "";
    if (Math.random() < 0.05) await env.DB.prepare("DELETE FROM audit_log WHERE at<?").bind(Date.now() - 400 * 864e5).run();
    let sql = "SELECT id,at,user_id,user_name,action,entity,summary FROM audit_log WHERE 1=1", args = [];
    if (before) { sql += " AND id<?"; args.push(before); }
    if (uid) { sql += " AND user_id=?"; args.push(uuid(uid)); }
    sql += " ORDER BY id DESC LIMIT 60";
    return json((await env.DB.prepare(sql).bind(...args).all()).results);
  }
  if (p === "/api/users" && m === "GET") {
    requireOwner(user);
    const r = await env.DB.prepare("SELECT id,email,name,role,active,created_at FROM users ORDER BY created_at").all();
    return json(r.results);
  }
  if ((mm = p.match(/^\/api\/users\/([^/]+)$/)) && m === "PATCH") {
    requireOwner(user);
    const id = uuid(mm[1]), b = await body(req);
    if (id === user.id) throw new HttpError(400, "Você não pode alterar a própria conta por aqui");
    const target = await env.DB.prepare("SELECT id,name,role,active FROM users WHERE id=?").bind(id).first();
    if (!target) throw new HttpError(404, "Usuário não encontrado");
    if (b.role !== undefined) { if (!["owner", "member"].includes(b.role)) throw new HttpError(400, "Papel inválido"); await env.DB.prepare("UPDATE users SET role=? WHERE id=?").bind(b.role, id).run(); }
    if (b.active !== undefined) {
      await env.DB.prepare("UPDATE users SET active=? WHERE id=?").bind(b.active ? 1 : 0, id).run();
      if (!b.active) { await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(id).run(); await pushTables(env); await env.DB.prepare("DELETE FROM push_subs WHERE user_id=?").bind(id).run(); }
    }
    if (b.logout === true) {
      const r = await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(id).run();
      await pushTables(env); await env.DB.prepare("DELETE FROM push_subs WHERE user_id=?").bind(id).run();
      await audit(env, user, "desconectou os aparelhos", "users", id, target.name + ": " + (r.meta.changes || 0) + " aparelho(s) desconectado(s). Precisa entrar de novo com a senha.");
    }
    if (b.role !== undefined && b.role !== target.role) await audit(env, user, "alterou", "users", id, target.name + ": " + (b.role === "owner" ? "virou administrador" : "virou membro"));
    if (b.active !== undefined && !!b.active !== !!target.active) await audit(env, user, b.active ? "reativou" : "desativou", "users", id, target.name + (b.active ? " pode entrar de novo" : " não pode mais entrar"));
    return json({ ok: true });
  }
  if (p === "/api/invites" && m === "POST") {
    requireOwner(user);
    const b = await body(req);
    const role = b.role === "owner" ? "owner" : "member";
    const code = b64u(rand(18)), now = Date.now();
    await env.DB.prepare("INSERT INTO invites(code_hash,role,note,created_by,created_at,expires_at) VALUES(?,?,?,?,?,?)").bind(await sha256(code), role, str(b.note, 100, false, "observação"), user.id, now, now + 7 * 864e5).run();
    await audit(env, user, "criou convite", "invites", null, "Convite para " + (role === "owner" ? "administrador" : "membro") + (b.note ? " (" + String(b.note).slice(0, 60) + ")" : ""));
    return json({ code, role, expires_at: now + 7 * 864e5 });
  }
  if (p === "/api/invites" && m === "GET") {
    requireOwner(user);
    const r = await env.DB.prepare("SELECT substr(code_hash,1,8) AS ref,role,note,created_at,expires_at,used_at FROM invites ORDER BY created_at DESC LIMIT 50").all();
    return json(r.results);
  }
  if (p === "/api/backup" && m === "GET") {
    requireOwner(user);
    const [c, q, s, h, u, e, pg] = await env.DB.batch([
      env.DB.prepare("SELECT * FROM clients"), env.DB.prepare("SELECT * FROM quotes"), env.DB.prepare("SELECT * FROM settings"),
      env.DB.prepare("SELECT * FROM price_history"), env.DB.prepare("SELECT id,email,name,role,active,created_at FROM users"),
      env.DB.prepare("SELECT * FROM events"), env.DB.prepare("SELECT * FROM payments"),
    ]);
    await audit(env, user, "baixou a cópia de segurança", "backup", null, "Cópia completa dos dados");
    /* registra quando e quem fez a cópia (aparece em Ajustes e some o lembrete do mês) */
    const nowB = Date.now(), lb = JSON.stringify({ at: nowB, by: user.name || user.email });
    await env.DB.prepare("INSERT INTO settings(k,value,version,updated_at,updated_by) VALUES('last_backup',?,1,?,?) ON CONFLICT(k) DO UPDATE SET value=excluded.value,version=settings.version+1,updated_at=excluded.updated_at,updated_by=excluded.updated_by").bind(lb, nowB, user.id).run();
    return json({ app: "oasis-assist", format: 3, exported_at: nowB, exported_by: user.email, clients: c.results, quotes: q.results, events: e.results, payments: pg.results, settings: s.results, price_history: h.results, users: u.results }, 200,
      { "Content-Disposition": `attachment; filename="oasis-backup-${new Date().toISOString().slice(0, 10)}.json"` });
  }

  throw new HttpError(404, "Rota não encontrada");
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(pushTick(env).catch(e => console.error("avisos", e))); },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/wa/hook/")) {
      try { return await waHook(req, env, url); }
      catch (e) { console.error(e); return new Response("Error", { status: 500, headers: SEC_HEADERS }); }
    }
    if (url.pathname.startsWith("/api/")) {
      try { return await api(req, env, url); }
      catch (e) {
        if (e instanceof HttpError) return json({ error: e.message, ...(e.extra || {}) }, e.status);
        console.error(e);
        return json({ error: "Erro interno. Tente de novo." }, 500);
      }
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Método não permitido", { status: 405, headers: SEC_HEADERS });
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(await getHtml(), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "Content-Security-Policy": CSP, ...SEC_HEADERS } });
    }
    if (url.pathname === "/manifest.webmanifest") {
      return new Response(JSON.stringify({ name: "Oásis Assist", short_name: "Oásis", start_url: "/", display: "standalone", background_color: "#04292c", theme_color: "#04292c", lang: "pt-BR", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] }), { headers: { "Content-Type": "application/manifest+json", ...SEC_HEADERS } });
    }
    if (PNG_ICONS[url.pathname]) {
      const b = atob(PNG_ICONS[url.pathname]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      return new Response(u, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400", ...SEC_HEADERS } });
    }
    if (url.pathname === "/icon.svg") {
      return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#04292c"/><rect x="14" y="12" width="16" height="40" rx="3" fill="#34d9c3" opacity=".85"/><rect x="34" y="12" width="16" height="40" rx="3" fill="#98d6d2" opacity=".6"/></svg>', { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400", ...SEC_HEADERS } });
    }
    if (url.pathname === "/privacidade" || url.pathname === "/privacidade/") {
      return new Response(PRIVACY_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", ...SEC_HEADERS } });
    }
    if (url.pathname === "/wa-conectar" || url.pathname === "/wa-conectar/") {
      return new Response(WA_CONNECT_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", ...SEC_HEADERS, ...WA_CONNECT_HEADERS } });
    }
    if (url.pathname === "/wa-conectar.js") {
      return new Response(WA_CONNECT_JS, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache", ...SEC_HEADERS } });
    }
    if (url.pathname === "/exclusao-de-dados" || url.pathname === "/exclusao-de-dados/") {
      return new Response(null, { status: 302, headers: { Location: "/privacidade#exclusao", ...SEC_HEADERS } });
    }
    if (url.pathname === "/version") {
      return new Response(JSON.stringify({ v: APP_VER }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SEC_HEADERS } });
    }
    if (url.pathname === "/sw.js") {
      return new Response(SW, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache", ...SEC_HEADERS } });
    }
    return new Response("Página não encontrada", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", ...SEC_HEADERS } });
  },
};

// Ícones em PNG (o Android não usa SVG na notificação). badge = silhueta branca (o Android pinta).
const APP_VER = "__APPVER__";
const PNG_ICONS = { "/badge.png": "iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAADlElEQVR42u2dvYsdZRSHn9/MrgZRg7GKBAuLiPhRSao0gmAnKFiYFKJE/wBbGwVBG0UQK0s/mmAROwvtLJPKgBBEJIWSKGiycfXuvfdY3POSYdHr7sw7s1v8HriwC7vvnHOe874zt5kDxhhjjDHGGGMmRbUXjIhqa0qKwxZXzZhqF76NiGaENdshRa8dU67bVBNaq7NKZ0TE0c66fdYvHTaT9GcRIWmx3yJJWpafgbs6aw/YANrq5j50R2ho8TuFfwU4AzwBbFRojpvAReAjSV/vJ9lS/Ig4DjwPPAwcBRYDcxZwDbgEXJC0PVSChnY+cAz4DHhmxBPuA+D17MDlHov/FPBaFv7vCsUvbAB3AD8C70n6obvbphRQztavgKeBHaDJTy0WnaTflPTWuuOoU/zHgXeAv4AZ0FaMKYAlcA9wPRvjj7436KZn8ds0/lIWfwZsZqKq+NnINefAGxHxqKTFv91Yc0dGRNwJnMv/2ck1asbU5Jo3gePA2Sx8r2Zu+m+AEPBydkQ74vFTEtsEXlwTdzmLTwIPAdsjx9UCt4BTEXF37jyNLiBvOss8Wx/pdMXY31cCOJW/L9eIOjly4bvXm2cdHux7pDcDA9hgOpS7YC+dqQnjaoYIH9q5U38rjEMY06BrNpgDxQIswAKMBViAsQALMBZgAcYCLMBYgAUYC7AAYwEWYCzAAowFWICxAAswFmABxgIswFiABRgLsABjARZgLMACjAVYgLEACzAWYAHGAizAWIAFGAuwAGMBFmAswAKMBViAsQALMBZgAUMJC7hNeZ37lLR7jGtqNJkASeXV9TeAn7g90GDszg/g8pq4y+64OkE85XrlFfY/992hfXdAK2kOXEj7y4m67Is1iZbGuAz8yupN62MeWUvgCPA98FtO75hMQJli8T6rWSqbrKZVxAhdNmP1mvzzkr75rxEmZYqFpBvA58C9WaQxmmOROc+BTw5qiE+Z1/Ik8CWrcR5UTLh7j/kWeBb4HYh1CXfiehV4LgXOKsbVZufPgQ+zKaYf4rMr2QeAt7NI91fstKvAx8C7knb2OjKq/F1EnAZeyOY4kjtKA3ajgC3gCvCppCtDil/liWHXwLRjwGPUGSGyBXwnabtb1H3Epc4DwwngPoaNsoo8sn+RdH137gf7cL4aGdiOtHbbd2zgGGMMO/lWWVu1A6v85W5ZY3hmxlUr1zi0Az2NMcYYY4wxxvw//wBoqnZRDXxZ5QAAAABJRU5ErkJggg==", "/icon-192.png": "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", "/icon-512.png": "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AAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAABAAuAQAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAABAAAAAAAQAAAAIAlwAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAgAAAAAAIAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAAQAAAAAAEAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAAIAAAAAACAAAABAAAAAAAQAAABAAME2ZKRSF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" };

// Service worker: guarda só a página do app para abrir sem internet. Nunca guarda respostas da API.
const SW = `const C="oasis-v1";
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.add("/")));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/api/"))return;
if(u.pathname==="/"||u.pathname==="/index.html"){e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put("/",cp));return r}).catch(()=>caches.match("/")))}});
self.addEventListener("push",e=>{let d={};try{d=e.data.json()}catch(x){d={title:"Oásis Assist",body:e.data?e.data.text():""}}
e.waitUntil(self.registration.showNotification(String(d.title||"Oásis Assist").slice(0,120),{body:String(d.body||"").slice(0,400),tag:d.tag||undefined,renotify:!!d.tag,icon:"/icon-192.png",badge:"/badge.png",data:{url:typeof d.url==="string"&&d.url.startsWith("/")?d.url:"/"}}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const url=(e.notification.data&&e.notification.data.url)||"/";
e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const c of l){if(new URL(c.url).origin===location.origin){c.focus();c.navigate&&c.navigate(url).catch(()=>{});return}}return clients.openWindow(url)}))});`;

// ---------- Política de Privacidade (pública; exigida pela Meta para o modo "Ao vivo") ----------
const PRIVACY_UPDATED = "6 de dezembro de 2026";
const PRIVACY_HTML = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Política de Privacidade · Oásis Vidros</title><meta name="description" content="Como a Oásis Vidros trata os dados pessoais de clientes (LGPD).">
<style>
:root{--bg:#f4f8f7;--card:#fff;--ink:#14302e;--mute:#557371;--acc:#0a6b66;--line:#d6e4e2}
@media (prefers-color-scheme:dark){:root{--bg:#04292c;--card:#08383a;--ink:#e6f4f2;--mute:#9cc0bc;--acc:#34d9c3;--line:#145150}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:28px 18px 60px}
header{display:flex;align-items:center;gap:14px;margin-bottom:8px}
.logo{width:48px;height:48px;border-radius:12px;flex:none}
h1{font-size:clamp(1.5rem,5vw,2rem);line-height:1.2;margin:0}
.sub{color:var(--mute);margin:4px 0 22px;font-size:.95rem}
section{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:0 0 14px}
h2{font-size:1.1rem;margin:0 0 8px;color:var(--acc)}
p{margin:0 0 10px}ul{margin:0 0 10px;padding-left:1.2em}li{margin:4px 0}
a{color:var(--acc);overflow-wrap:anywhere}
.box{border-left:4px solid var(--acc);padding:10px 14px;background:color-mix(in srgb,var(--acc) 8%,transparent);border-radius:8px}
footer{color:var(--mute);font-size:.85rem;text-align:center;margin-top:24px}
</style></head><body><main>
<header><img class="logo" src="/icon.svg" alt=""><div><h1>Política de Privacidade</h1></div></header>
<p class="sub">Oásis Vidros · CNPJ 53.207.252/0001-52 · Atualizada em ${PRIVACY_UPDATED}</p>

<section><h2>1. Quem somos</h2>
<p>A <b>Oásis Vidros</b> (CNPJ 53.207.252/0001-52), vidraçaria localizada na Bahia, é a responsável (controladora) pelos dados pessoais tratados nesta página, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a "LGPD").</p>
<p>O <b>Oásis Assist</b> é o sistema interno que a nossa equipe usa para fazer orçamentos, organizar a agenda de medições e instalações, controlar pagamentos e acompanhar o atendimento pelo WhatsApp. Ele não é aberto ao público: só pessoas da equipe, com login e senha, têm acesso.</p></section>

<section><h2>2. Quais dados tratamos</h2>
<ul>
<li><b>Dados de contato e cadastro:</b> nome, telefone/WhatsApp, e-mail, endereço e, quando necessário para recibo ou nota, CPF ou CNPJ.</li>
<li><b>Dados do serviço:</b> itens e medidas do orçamento, valores, datas de medição e instalação, pagamentos e recibos.</li>
<li><b>Mensagens do WhatsApp:</b> quando você conversa com o WhatsApp da Oásis Vidros, recebemos pelo WhatsApp Business Platform (Meta) o texto das mensagens, a data e hora, o seu número e o nome do seu perfil. Isso serve para a equipe ver quem está aguardando resposta e para montar o seu orçamento sem precisar digitar tudo de novo.</li>
<li><b>Dados de uso da equipe:</b> registros de acesso e de alterações feitas no sistema, para segurança.</li>
</ul>
<p>Não coletamos dados sensíveis (como saúde, religião ou biometria) e não usamos cookies de propaganda ou rastreamento.</p></section>

<section><h2>3. Para que usamos e com qual base legal</h2>
<ul>
<li>Fazer e enviar orçamentos, agendar e executar o serviço: <b>procedimentos preliminares e execução de contrato</b> (art. 7º, V, da LGPD).</li>
<li>Emitir recibos e cumprir obrigações fiscais e contábeis: <b>cumprimento de obrigação legal</b> (art. 7º, II).</li>
<li>Responder às suas mensagens, lembrar de pagamentos combinados e manter a segurança do sistema: <b>legítimo interesse</b> (art. 7º, IX), sempre de forma compatível com o que você espera de uma vidraçaria que está atendendo você.</li>
</ul>
<p>Não vendemos, não alugamos e não usamos os seus dados para publicidade.</p></section>

<section><h2>4. Com quem os dados são compartilhados</h2>
<p>Somente com empresas que nos prestam serviço técnico (operadores), na medida do necessário:</p>
<ul>
<li><b>Cloudflare</b>: hospedagem do sistema e do banco de dados. Também fornece a ferramenta de inteligência artificial que, quando a equipe pede, ajuda a transformar o texto de um pedido em itens de orçamento. Esse texto não é usado para treinar modelos.</li>
<li><b>Meta (WhatsApp)</b>: entrega das mensagens trocadas pelo WhatsApp, conforme os termos e a política do próprio WhatsApp.</li>
</ul>
<p>Esses serviços podem armazenar dados em servidores fora do Brasil, com as garantias previstas na LGPD (arts. 33 a 36). Também podemos fornecer dados quando exigido por lei ou por ordem de autoridade competente.</p></section>

<section><h2>5. Por quanto tempo guardamos</h2>
<p>Guardamos os dados enquanto forem necessários para o atendimento e para a garantia do serviço, e pelo prazo exigido pela legislação fiscal (em geral, 5 anos para documentos de pagamento). Os registros de atividade do sistema são guardados por cerca de 1 ano. Depois disso, os dados são excluídos ou anonimizados, a não ser que a lei exija que sejam mantidos.</p></section>

<section><h2>6. Como protegemos</h2>
<ul>
<li>Acesso só para a equipe, com login individual e senha protegida por criptografia.</li>
<li>Conexão sempre criptografada (HTTPS).</li>
<li>As mensagens do WhatsApp só são aceitas se vierem comprovadamente da Meta (assinatura digital).</li>
<li>Registro de quem acessou e de quem alterou informações, e possibilidade de desconectar aparelhos perdidos.</li>
</ul></section>

<section><h2>7. Seus direitos</h2>
<p>Pela LGPD (art. 18), você pode pedir a qualquer momento: confirmação de que tratamos seus dados; acesso a eles; correção de dados errados ou desatualizados; anonimização, bloqueio ou exclusão do que for desnecessário; portabilidade; informação sobre com quem compartilhamos; e revisão do consentimento, quando ele for a base usada.</p>
<p>Respondemos em até <b>15 dias</b>. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD) em <a href="https://www.gov.br/anpd" rel="noopener">gov.br/anpd</a>.</p></section>

<section id="exclusao"><h2>8. Como pedir a exclusão dos seus dados</h2>
<div class="box">
<p><b>1.</b> Envie uma mensagem para o WhatsApp da Oásis Vidros, <b>+55 75 8815-9008</b>, ou uma mensagem direta no Instagram <b>@oasis_vidros</b>, com o texto: <i>"Quero excluir meus dados"</i>.</p>
<p><b>2.</b> Informe seu nome e o telefone usado no atendimento. Podemos pedir uma confirmação simples para ter certeza de que é você.</p>
<p><b>3.</b> Em até <b>15 dias</b>, excluímos seu cadastro, suas conversas e seus orçamentos do sistema e avisamos você.</p>
</div>
<p>Atenção: recibos e registros de pagamento precisam ser guardados pelo prazo exigido pela lei fiscal. Nesse caso, eles ficam bloqueados, sem uso para nenhuma outra finalidade, e são apagados ao fim do prazo.</p>
<p>Para apagar a conversa também do seu celular, use as opções do próprio WhatsApp.</p></section>

<section><h2>9. Contato</h2>
<p>Dúvidas sobre esta política ou sobre seus dados: WhatsApp <b>+55 75 8815-9008</b> · Instagram <a href="https://www.instagram.com/oasis_vidros/" rel="noopener">@oasis_vidros</a>.</p>
<p>Esta política pode ser atualizada. A data da última atualização fica sempre no topo da página.</p></section>

<footer>Oásis Vidros · CNPJ 53.207.252/0001-52</footer>
</main></body></html>`;

// ---------- Página "Conectar WhatsApp da loja" (coexistência) ----------
// Só esta página carrega o SDK da Meta; o resto do sistema continua sem scripts de fora.
const WA_CONNECT_HEADERS = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' https://connect.facebook.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.facebook.com https://*.fbcdn.net; connect-src 'self' https://*.facebook.com; frame-src https://*.facebook.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};
const WA_CONNECT_HTML = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Conectar WhatsApp da loja · Oásis Assist</title><meta name="robots" content="noindex">
<style>
:root{--bg:#f4f8f7;--card:#fff;--ink:#14302e;--mute:#557371;--acc:#0a6b66;--line:#d6e4e2;--ok:#1e7d4f;--err:#b3261e}
@media (prefers-color-scheme:dark){:root{--bg:#04292c;--card:#08383a;--ink:#e6f4f2;--mute:#9cc0bc;--acc:#34d9c3;--line:#145150;--ok:#5fd39a;--err:#ff8a80}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:620px;margin:0 auto;padding:24px 16px 60px}
header{display:flex;align-items:center;gap:12px;margin-bottom:16px}.logo{width:44px;height:44px;border-radius:12px;flex:none}
h1{font-size:clamp(1.3rem,5vw,1.7rem);line-height:1.2;margin:0}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:0 0 14px}
ol{padding-left:1.2em;margin:8px 0}li{margin:6px 0}
button,.btn{display:block;width:100%;min-height:52px;border:0;border-radius:12px;background:#1877f2;color:#fff;font:600 1.05rem system-ui,sans-serif;cursor:pointer;text-align:center;text-decoration:none;line-height:52px;padding:0 14px}
button:disabled{opacity:.55;cursor:wait}.btn.s{background:transparent;color:var(--acc);border:1px solid var(--acc);margin-top:10px}
.note{color:var(--mute);font-size:.92rem}.ok{color:var(--ok);font-weight:600}.err{color:var(--err);font-weight:600}
</style></head><body><main>
<header><img class="logo" src="/icon.svg" alt=""><h1>Conectar WhatsApp da loja</h1></header>
<div class="card" id="st"><p class="note">Carregando…</p></div>
<div class="card"><b>Como funciona (coexistência)</b>
<ol><li>Clique no botão azul. Abre uma janela <b>da própria Meta</b> (Facebook).</li>
<li>Entre com o Facebook da administradora do portfólio <b>Oásis Vidros</b>.</li>
<li>Escolha <b>"Conectar seu app WhatsApp Business"</b> e informe o número da loja.</li>
<li>No celular da loja, o WhatsApp Business mostra um <b>QR code / confirmação</b>: siga as instruções do celular.</li>
<li>Aceite compartilhar o <b>histórico de conversas</b> (opcional, mas recomendado).</li></ol>
<p class="note">🔒 O WhatsApp continua funcionando normalmente no celular. Senhas e códigos são digitados só nas telas da Meta e do WhatsApp — o Oásis Assist nunca vê.</p></div>
<a class="btn s" href="/">Voltar para o Oásis Assist</a>
</main><script src="/wa-conectar.js"></script></body></html>`;
const WA_CONNECT_JS = `(function(){"use strict";
var st=document.getElementById("st"),CFG=null,ES={code:null,data:null,sent:false,t:null};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function show(h){st.innerHTML=h}
function api(path,data){return fetch(path,{method:data?"POST":"GET",credentials:"same-origin",headers:data?{"Content-Type":"application/json","X-Oasis":"1"}:{},body:data?JSON.stringify(data):undefined})
 .then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var e=new Error(j.error||("Erro "+r.status));e.status=r.status;throw e}return j})})}
function dt(ms){return new Date(ms).toLocaleString("pt-BR",{timeZone:"America/Bahia",dateStyle:"short",timeStyle:"short"})}
function render(){var e=CFG.es||{};
 if(!CFG.connected||!CFG.has_secret||!e.app_id||!e.config_id){show('<p class="err">Falta configurar.</p><p>No Oásis Assist, em <b>Ajustes → WhatsApp</b>, preencha: endereço do webhook, chave secreta do app, <b>ID do aplicativo</b> e <b>ID da configuração</b>. Depois volte aqui.</p>');return}
 var man=e.phone_id&&e.mode==="manual",h=man?'<p class="note">Agora está ligado pela chave: '+esc(e.phone||e.phone_id)+'. Ao conectar o número da loja, ele substitui essa ligação.</p><button id="go" disabled>Carregando a Meta…</button><p class="note" id="msg"></p>':e.phone_id?'<p class="ok">✅ Conectado: '+esc(e.phone||e.phone_id)+(e.name?" · "+esc(e.name):"")+'</p><p class="note">Desde '+dt(e.at)+'. Para trocar de número, desconecte em Ajustes → WhatsApp e conecte de novo.</p>':
  '<p>Tudo pronto para conectar o número da loja <b>sem tirar o WhatsApp do celular</b>.</p><button id="go" disabled>Carregando a Meta…</button><p class="note" id="msg"></p>';
 show(h);if(!e.phone_id||man)loadSdk(e.app_id)}
function loadSdk(appId){
 window.fbAsyncInit=function(){FB.init({appId:appId,autoLogAppEvents:true,xfbml:false,version:"${GRAPH_V}"});var b=document.getElementById("go");if(b){b.disabled=false;b.textContent="Conectar WhatsApp da loja";b.onclick=start}};
 var s=document.createElement("script");s.src="https://connect.facebook.net/pt_BR/sdk.js";s.async=true;s.crossOrigin="anonymous";
 s.onerror=function(){var m=document.getElementById("msg");if(m)m.innerHTML='<span class="err">Não foi possível carregar a Meta. Verifique a internet ou desative bloqueadores de anúncio nesta página.</span>'};
 document.head.appendChild(s)}
function msg(h){var m=document.getElementById("msg");if(m)m.innerHTML=h}
window.addEventListener("message",function(ev){var host="";try{host=new URL(ev.origin).hostname}catch(x){return}
 if(!/(^|\\.)facebook\\.com$/.test(host))return;var d;try{d=typeof ev.data==="string"?JSON.parse(ev.data):ev.data}catch(x){return}
 if(!d||d.type!=="WA_EMBEDDED_SIGNUP")return;
 if(/^FINISH/.test(d.event||"")){ES.data=d.data||{};tryFinish()}
 else if(d.event==="CANCEL"){msg('Conexão cancelada'+(d.data&&d.data.current_step?" (etapa: "+esc(d.data.current_step)+")":"")+'. Pode tentar de novo.');reset()}
 else if(d.event==="ERROR"){msg('<span class="err">A Meta informou um erro: '+esc(d.data&&d.data.error_message||"desconhecido")+'</span>');reset()}});
function reset(){var b=document.getElementById("go");if(b){b.disabled=false;b.textContent="Conectar WhatsApp da loja"}}
function start(){var b=document.getElementById("go");b.disabled=true;b.textContent="Aguardando a janela da Meta…";ES={code:null,data:null,sent:false,t:null};msg("");
 FB.login(function(r){if(r&&r.authResponse&&r.authResponse.code){ES.code=r.authResponse.code;tryFinish();ES.t=setTimeout(function(){tryFinish(true)},8000)}
  else{msg("A janela foi fechada antes de terminar. Pode tentar de novo.");reset()}},
  {config_id:CFG.es.config_id,response_type:"code",override_default_response_type:true,extras:{setup:{},featureType:"whatsapp_business_app_onboarding",sessionInfoVersion:"3"}})}
function tryFinish(force){if(ES.sent||!ES.code||(!ES.data&&!force))return;ES.sent=true;clearTimeout(ES.t);
 var b=document.getElementById("go");if(b)b.textContent="Finalizando…";msg("Ligando o número ao Oásis Assist…");
 var d=ES.data||{};api("/api/wa/es",{action:"finish",code:ES.code,phone_number_id:d.phone_number_id||"",waba_id:d.waba_id||""}).then(function(c){CFG=c;render();
  var sy=c.sync||{},ok=sy.history==="ok"||sy.smb_app_state_sync==="ok";
  st.innerHTML+='<p class="note">'+(ok?"📥 Pedimos à Meta os contatos e o histórico de conversas. Eles chegam aos poucos (pode levar algumas horas).":"⚠️ O número foi conectado, mas o pedido do histórico não foi aceito agora: "+esc(sy.history||"")+". Dá para pedir de novo em Ajustes → WhatsApp (em até 24 horas).")+'</p>'},
  function(e){msg('<span class="err">'+esc(e.message)+'</span>');reset()})}
api("/api/wa/config").then(function(c){CFG=c;render()},function(e){
 if(e.status===401)show('<p class="err">Entre no Oásis Assist primeiro.</p><a class="btn" href="/">Entrar</a>');
 else if(e.status===403)show('<p class="err">Só administradores podem conectar o WhatsApp.</p>');
 else show('<p class="err">'+esc(e.message)+'</p>')})})();`;
