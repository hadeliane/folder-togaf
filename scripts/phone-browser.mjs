import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

process.env.PORT = "3012";
const { server } = await import("./dev.mjs");
if (!server.listening) await once(server, "listening");
let browser;
const base = "http://127.0.0.1:3012";
await mkdir("test-artifacts", { recursive: true });
const samples = [
  ["br", "21999999999", "+5521999999999"],
  ["ao", "923123456", "+244923123456"],
  ["mz", "821234567", "+258821234567"],
  ["pt", "912345678", "+351912345678"],
  ["us", "2025550123", "+12025550123"],
];

async function instance(page, action, value) {
  return page.evaluate(async ({ action, value }) => {
    const { default: library } = await import("/vendor/intl-tel-input/js/intlTelInput.mjs");
    const iti = library.getInstance(document.getElementById("interest-whatsapp"));
    await iti.promise;
    if (action === "country") iti.setSelectedCountry(value);
    if (action === "number") iti.setNumber(value);
    return { country: iti.getSelectedCountry().iso2, valid: iti.isValidNumber(), number: iti.getNumber() };
  }, { action, value });
}

try {
  browser = await chromium.launch();
  for (const width of [360, 390, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: width < 500, hasTouch: width < 500, deviceScaleFactor: width < 500 ? 2 : 1 });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`${base}/inscricao-curso-togaf/`);
    assert.equal((await instance(page)).country, "br");
    assert.equal(await page.locator(".iti__selected-dial-code").textContent(), "+55");
    await page.locator(".iti__selected-country").click();
    const search = page.getByPlaceholder("Pesquisar país ou DDI");
    await search.waitFor({ state: "visible" });
    assert.deepEqual(await page.locator(".iti__country").evaluateAll(items => items.slice(0, 4).map(item => item.dataset.iso2)), ["br", "ao", "mz", "pt"]);
    for (const [query, code] of [["Angola", "ao"], ["+244", "ao"], ["Moçambique", "mz"], ["+258", "mz"]]) {
      await search.fill(query);
      await page.locator(`.iti__country[data-iso2="${code}"]:visible`).waitFor();
    }
    await page.screenshot({ path: `test-artifacts/countries-${width}.png` });
    await page.locator('.iti__country[data-iso2="mz"]:visible').click();
    assert.equal((await instance(page)).country, "mz");
    for (const [country, local, expected] of samples) {
      await instance(page, "country", country);
      await page.locator("#interest-whatsapp").fill("");
      await page.locator("#interest-whatsapp").pressSequentially(local);
      const result = await instance(page);
      assert.equal(result.valid, true, `${width}: ${country}`);
      assert.equal(result.number, expected);
      await page.locator("#interest-name").fill("Teste local");
      await page.locator("#interest-email").fill("teste@example.com");
      const pending = page.waitForRequest(request => request.url().endsWith("/api/solicitar-inscricao") && request.method() === "POST");
      await page.locator("#submit-interest").click();
      const sent = await pending;
      assert.equal(sent.postDataJSON().whatsapp, expected);
      await page.locator("#interest-success").waitFor({ state: "visible" });
      await page.reload();
      await instance(page);
    }
    // Invalid numbers never trigger a submission.
    await page.locator("#interest-name").fill("Teste local");
    await page.locator("#interest-email").fill("teste@example.com");
    await page.locator("#interest-whatsapp").fill("123");
    let requests = 0;
    const count = request => { if (request.url().endsWith("/api/solicitar-inscricao")) requests++; };
    page.on("request", count);
    await page.locator("#submit-interest").click();
    await page.locator('#interest-whatsapp[aria-invalid="true"]').waitFor();
    assert.equal(requests, 0);
    page.off("request", count);
    // Pasting the full international number switches the country automatically.
    await page.locator("#interest-whatsapp").fill("+244923123456");
    await page.locator("#interest-whatsapp").blur();
    const pasted = await instance(page);
    assert.equal(pasted.number, "+244923123456");
    assert.equal(pasted.country, "ao");
    const fits = await page.evaluate(() => {
      const input = document.getElementById("interest-whatsapp").getBoundingClientRect();
      const selected = document.querySelector(".iti__country-container").getBoundingClientRect();
      const css = getComputedStyle(document.getElementById("interest-whatsapp"));
      return document.documentElement.scrollWidth <= innerWidth && input.right <= innerWidth && input.left + parseFloat(css.paddingLeft) >= selected.right;
    });
    assert.equal(fits, true, `layout ${width}`);
    await page.locator("#interest-whatsapp").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-artifacts/phone-${width}.png`, fullPage: true });
    assert.deepEqual(errors, []);
    console.log(`OK ${width}px: busca, BR/AO/MZ/PT/US, E.164, validação, envio simulado, layout.`);
    await context.close();
  }
  // Loading failure and provider rejection retain the filled form.
  const page = await browser.newPage();
  await page.route("**/js/utils.js", route => route.abort());
  await page.goto(`${base}/inscricao-curso-togaf/`);
  await page.locator("#submit-interest").click();
  await page.getByText("Não foi possível carregar o campo de telefone.", { exact: false }).waitFor();
  assert.equal(await page.locator("#submit-interest").isEnabled(), true);
  await page.unroute("**/js/utils.js");
  await page.reload();
  await instance(page, "number", "+258821234567");
  await page.locator("#interest-name").fill("Teste local");
  await page.locator("#interest-email").fill("teste@example.com");
  await page.route("**/api/solicitar-inscricao", route => route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ success: false, code: "EMAIL_SEND_FAILED" }) }));
  await page.locator("#submit-interest").click();
  await page.getByText("Não conseguimos enviar sua solicitação por e-mail.", { exact: false }).waitFor();
  assert.equal((await instance(page)).number, "+258821234567");
  assert.equal(await page.locator("#course-interest-form").isVisible(), true);
  console.log("OK falha de carregamento e falha de e-mail: campos preservados.");
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
