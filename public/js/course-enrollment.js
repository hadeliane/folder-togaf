import intlTelInput from "../vendor/intl-tel-input/js/intlTelInput.mjs";
import pt from "../vendor/intl-tel-input/js/locale/pt.js";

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

const phone = intlTelInput(fields.whatsapp.input, {
  initialCountry: "br",
  countryOrder: ["br", "ao", "mz", "pt"],
  countryNameLocale: "pt-BR",
  uiTranslations: { ...pt, searchPlaceholder: "Pesquisar país ou DDI" },
  countrySearch: true,
  countrySelectorMode: "AUTO",
  separateDialCode: true,
  showFlags: true,
  formatAsYouType: true,
  loadUtils: () => import("../vendor/intl-tel-input/js/utils.js"),
});
// Handle loading failure immediately, including before the first submission.
const phoneReady = phone.promise.then(() => true, () => false);
fields.whatsapp.input.addEventListener("countrychange", () => setError("whatsapp", ""));

function setError(key, message) { fields[key].error.textContent = message; fields[key].input.setAttribute("aria-invalid", message ? "true" : "false"); }
function validate() {
  let valid = true;
  const name = fields.name.input.value.trim(), email = fields.email.input.value.trim();
  setError("name", name.length >= 2 ? "" : "Informe seu nome.");
  setError("email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Informe um e-mail válido.");
  setError("whatsapp", phone.isValidNumber() && !phone.getExtension() ? "" : "Informe um WhatsApp válido para o país selecionado, sem ramal.");
  for (const field of Object.values(fields)) if (field.error.textContent) valid = false;
  if (!valid) Object.values(fields).find((field) => field.error.textContent)?.input.focus();
  return valid;
}

for (const [key, field] of Object.entries(fields)) field.input.addEventListener("input", () => setError(key, ""));

form.addEventListener("submit", async (event) => {
  event.preventDefault(); formError.textContent = "";
  submitButton.disabled = true; submitButton.textContent = "Enviando...";
  try {
    if (!await phoneReady) throw new Error("PHONE_UNAVAILABLE");
    if (!validate()) return;
    const payload = { name: fields.name.input.value, email: fields.email.input.value, whatsapp: phone.getNumber(), company: document.getElementById("interest-company").value, website: document.getElementById("interest-website").value };
    if (!apiBase) throw new Error("SERVICE_NOT_CONFIGURED");
    const response = await fetch(`${apiBase}/${endpoint}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) throw Object.assign(new Error(result.code || "REQUEST_FAILED"), { status: response.status });
    form.hidden = true; success.hidden = false; success.querySelector("h2").focus?.(); success.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (error) {
    console.error("Course interest submission failed", { code: error.message, status: error.status });
    const messages = {
      PHONE_UNAVAILABLE: "Não foi possível carregar o campo de telefone. Atualize a página e tente novamente ou escreva para info@se7ti.com.br.",
      RATE_LIMITED: "Recebemos várias tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
      INVALID_PAYLOAD: "Alguns dados não puderam ser validados. Confira os campos e tente novamente.",
      EMAIL_SEND_FAILED: "Não conseguimos enviar sua solicitação por e-mail. Seus dados continuam preenchidos; tente novamente em alguns instantes.",
      SERVICE_NOT_CONFIGURED: "O envio pelo formulário ainda não está disponível. Entre em contato pelo e-mail info@se7ti.com.br.",
      SERVICE_UNAVAILABLE: "Nosso serviço de inscrição está temporariamente indisponível. Seus dados continuam preenchidos; tente novamente em alguns instantes.",
    };
    formError.textContent = messages[error.message] || "Não conseguimos confirmar o envio da sua solicitação por e-mail. Aguarde alguns instantes e tente novamente.";
  } finally { submitButton.disabled = false; submitButton.textContent = "Solicitar minha inscrição"; }
});
