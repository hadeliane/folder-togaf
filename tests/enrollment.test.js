import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { buildEmail, createHandler, normalizeWhatsapp } from "../email-service/handler.js";
import { createEmailWorker } from "../email-service/worker.js";

const origin = "https://curso-togaf.se7ti.com.br";
const payload = { name: "Maria Silva", email: "maria@example.com", whatsapp: "+351 912 345 678", company: "Empresa", website: "" };
const request = (data = payload) => new Request("https://email.example/solicitar-inscricao", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(data) });

function fixture(notify) {
  const emails = [];
  const handler = createHandler({ allowedOrigins: [origin], notify: notify || (async email => { emails.push(email); return "email-id"; }) });
  return { emails, handler };
}

test("envia a solicitação por e-mail sem etapa de armazenamento", async () => {
  const f = fixture();
  const response = await f.handler(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(f.emails.length, 1);
  assert.match(f.emails[0].html, /\+351912345678/);
  assert.deepEqual(f.emails[0].replyTo, { name: payload.name, email: payload.email });
});

test("só retorna sucesso depois que o serviço aceita o e-mail", async () => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const f = fixture(async () => { await pending; return "email-id"; });
  let finished = false;
  const response = f.handler(request()).then(result => { finished = true; return result; });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(finished, false);
  release();
  assert.equal((await response).status, 200);
});

test("falha ou ausência de aceite do provedor retorna erro", async () => {
  for (const notify of [async () => { throw new Error("offline"); }, async () => null]) {
    const response = await fixture(notify).handler(request());
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { success: false, code: "EMAIL_SEND_FAILED" });
  }
});

test("origens não autorizadas, dados inválidos e honeypot não enviam e-mail", async () => {
  const f = fixture();
  const blocked = new Request("https://email.example/solicitar-inscricao", { method: "POST", headers: { origin: "https://other.example" }, body: JSON.stringify(payload) });
  assert.equal((await f.handler(blocked)).status, 403);
  for (const data of [{ ...payload, email: "x" }, { ...payload, name: "a" }, { ...payload, whatsapp: "123" }]) assert.equal((await f.handler(request(data))).status, 400);
  assert.equal((await f.handler(request({ ...payload, website: "spam" }))).status, 200);
  assert.equal(f.emails.length, 0);
  const options = await f.handler(new Request("https://email.example", { method: "OPTIONS", headers: { origin } }));
  assert.equal(options.status, 204);
  assert.equal(options.headers.get("access-control-allow-origin"), origin);
});

test("payload muito grande é recusado sem enviar", async () => {
  const f = fixture();
  assert.equal((await f.handler(request({ ...payload, name: "x".repeat(11000) }))).status, 413);
  assert.equal(f.emails.length, 0);
});

test("mensagem escapa HTML inserido nos campos", () => {
  const email = buildEmail({ ...payload, name: "<script>", company: "A & B" });
  assert.match(email.html, /&lt;script&gt;/);
  assert.match(email.html, /A &amp; B/);
});

test("worker faz somente uma chamada ao envio transacional, para info@se7ti.com.br", async () => {
  const calls = [];
  const worker = createEmailWorker(async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) });
    return new Response(JSON.stringify({ messageId: "test-email-id" }), { status: 201 });
  });
  const response = await worker.fetch(request(), { BREVO_API_KEY: "fake-test-key", EMAIL_FROM: "SE7Ti <curso@example.com>" });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.brevo.com/v3/smtp/email");
  assert.deepEqual(calls[0].body.to, [{ email: "info@se7ti.com.br" }]);
  assert.equal(calls[0].body.replyTo.email, payload.email);
});

test("worker não envia sem configuração e rejeita erro do provedor", async () => {
  let calls = 0;
  const worker = createEmailWorker(async () => { calls++; return new Response('{}', { status: 401 }); });
  assert.equal((await worker.fetch(request(), {})).status, 502);
  assert.equal(calls, 0);
  assert.equal((await worker.fetch(request(), { BREVO_API_KEY: "fake", EMAIL_FROM: "curso@example.com" })).status, 502);
  assert.equal(calls, 1);
});

async function frontend({ result = { success: true }, api = "https://email.example" } = {}) {
  const elements = {}, calls = [];
  const document = {
    getElementById(id) { return elements[id] ??= { value: "", hidden: false, textContent: "", events: {}, addEventListener(name, fn) { this.events[name] = fn; }, setAttribute() {}, focus() {}, scrollIntoView() {}, querySelector() { return { focus() {} }; } }; },
    querySelector(selector) { return { content: selector.includes("api-base-url") ? api : "solicitar-inscricao" }; }
  };
  const context = vm.createContext({ document, location: { hostname: "curso-togaf.se7ti.com.br" }, console: { error() {} }, AbortSignal, fetch: async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); if (result instanceof Error) throw result; return { ok: result.success, json: async () => result }; } });
  vm.runInContext(await readFile(new URL("../public/js/course-enrollment.js", import.meta.url), "utf8"), context);
  for (const [id, value] of [["interest-name", payload.name], ["interest-email", payload.email], ["interest-whatsapp", payload.whatsapp]]) elements[id].value = value;
  return { context, elements, calls, submit: () => elements["course-interest-form"].events.submit({ preventDefault() {} }) };
}

test("navegador e servidor validam números internacionais sem máscara brasileira obrigatória", async () => {
  const f = await frontend();
  for (const [input, expected] of [["+55 (21) 99999-9999", "+5521999999999"], ["+351 912 345 678", "+351912345678"], ["+1 202 555 0123", "+12025550123"], ["0044 20 7946 0958", "+442079460958"], ["+1234567890123456", null], ["+012345678", null], ["21999999999", null], ["+351abc912345678", null]]) {
    assert.equal(normalizeWhatsapp(input), expected);
    assert.equal(f.context.normalizeWhatsapp(input), expected);
  }
});

test("formulário envia para o serviço de e-mail e exibe confirmação após aceite", async () => {
  const f = await frontend(); await f.submit();
  assert.equal(f.calls[0].url, "https://email.example/solicitar-inscricao");
  assert.equal(f.calls[0].body.whatsapp, "+351912345678");
  assert.equal(f.elements["course-interest-form"].hidden, true);
  assert.equal(f.elements["interest-success"].hidden, false);
});

test("erro de envio preserva os campos e não mostra sucesso", async () => {
  for (const result of [new Error("offline"), { success: false, code: "EMAIL_SEND_FAILED" }]) {
    const f = await frontend({ result }); await f.submit();
    assert.equal(f.elements["course-interest-form"].hidden, false);
    assert.equal(f.elements["interest-whatsapp"].value, payload.whatsapp);
    assert.equal(f.elements["submit-interest"].disabled, false);
    assert.ok(f.elements["form-error"].textContent);
  }
});

test("sem URL configurada, não tenta enviar e informa o e-mail para contato", async () => {
  const f = await frontend({ api: "" }); await f.submit();
  assert.equal(f.calls.length, 0);
  assert.match(f.elements["form-error"].textContent, /info@se7ti\.com\.br/);
});
