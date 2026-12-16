const form = document.getElementById("course-interest-form");
const success = document.getElementById("interest-success");
const submitButton = document.getElementById("submit-interest");
const formError = document.getElementById("form-error");
const configuredBase = document.querySelector('meta[name="api-base-url"]')?.content?.replace(/\/$/, "") || "";
const apiBase = ["127.0.0.1", "localhost"].includes(location.hostname) ? "/api" : configuredBase;
const endpoint = document.querySelector('meta[name="enrollment-endpoint"]')?.content || "solicitar-inscricao";

const fields = {
  name: { input: document.getElementById("interest-name"), error: document.getElementById("name-error") },
  email: { input: document.getElementById("interest-email"), error: document.getElementById("email-error") },
  whatsapp: { input: document.getElementById("interest-whatsapp"), error: document.getElementById("whatsapp-error") },
};

function normalizeWhatsapp(value) {
  const input = String(value || "").trim();
  if (!/^(?:\+|00)[\d\s().-]+$/.test(input)) return null;
  const international = input.replace(/^00/, "+");
  const normalized = `+${international.replace(/\D/g, "")}`;
  return /^\+[1-9]\d{7,14}$/.test(normalized) ? normalized : null;
}

// Apply a Brazilian mask only to +55; other countries keep their full
// international number without a fixed Brazilian length or area code.
fields.whatsapp.input.addEventListener("blur", () => {
  const normalized = normalizeWhatsapp(fields.whatsapp.input.value);
  if (!normalized) return;
  fields.whatsapp.input.value = normalized.replace(
    /^\+55(\d{2})(\d{4,5})(\d{4})$/,
    "+55 ($1) $2-$3"
  );
});

function setError(key, message) { fields[key].error.textContent = message; fields[key].input.setAttribute("aria-invalid", message ? "true" : "false"); }
function validate() {
  let valid = true;
  const name = fields.name.input.value.trim(), email = fields.email.input.value.trim(), whatsapp = normalizeWhatsapp(fields.whatsapp.input.value);
  setError("name", name.length >= 2 ? "" : "Informe seu nome.");
  setError("email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Informe um e-mail válido.");
  setError("whatsapp", whatsapp ? "" : "Informe +, o código do país e o número. Exemplos: +55 21 99999-9999 ou +351 912 345 678.");
  for (const field of Object.values(fields)) if (field.error.textContent) valid = false;
  if (!valid) Object.values(fields).find((field) => field.error.textContent)?.input.focus();
  return valid;
}

for (const [key, field] of Object.entries(fields)) field.input.addEventListener("input", () => setError(key, ""));

form.addEventListener("submit", async (event) => {
  event.preventDefault(); formError.textContent = "";
  if (!validate()) return;
  submitButton.disabled = true; submitButton.textContent = "Enviando...";
  const payload = { name: fields.name.input.value, email: fields.email.input.value, whatsapp: normalizeWhatsapp(fields.whatsapp.input.value), company: document.getElementById("interest-company").value, website: document.getElementById("interest-website").value };
  try {
    if (!apiBase) throw new Error("SERVICE_NOT_CONFIGURED");
    const response = await fetch(`${apiBase}/${endpoint}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) throw Object.assign(new Error(result.code || "REQUEST_FAILED"), { status: response.status });
    form.hidden = true; success.hidden = false; success.querySelector("h2").focus?.(); success.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (error) {
    console.error("Course interest submission failed", { code: error.message, status: error.status });
    const messages = {
      RATE_LIMITED: "Recebemos várias tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
      INVALID_PAYLOAD: "Alguns dados não puderam ser validados. Confira os campos e tente novamente.",
      EMAIL_SEND_FAILED: "Não conseguimos enviar sua solicitação por e-mail. Seus dados continuam preenchidos; tente novamente em alguns instantes.",
      SERVICE_NOT_CONFIGURED: "O envio pelo formulário ainda não está disponível. Entre em contato pelo e-mail info@se7ti.com.br.",
      SERVICE_UNAVAILABLE: "Nosso serviço de inscrição está temporariamente indisponível. Seus dados continuam preenchidos; tente novamente em alguns instantes.",
    };
    formError.textContent = messages[error.message] || "Não conseguimos confirmar o envio da sua solicitação por e-mail. Aguarde alguns instantes e tente novamente.";
  } finally { submitButton.disabled = false; submitButton.textContent = "Solicitar minha inscrição"; }
});
