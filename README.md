# Hotsite do curso TOGAF® — SE7Ti

Site para **https://curso-togaf.se7ti.com.br**, composto pelo folder do curso, pela página de inscrição e pelo envio da solicitação por e-mail para **info@se7ti.com.br**.

Os contatos não são gravados em banco de dados nem em listas de contatos. O formulário apenas transmite os dados para compor o e-mail de solicitação.

## Executar

Requer Node.js 22 ou superior. A prévia e os testes usam simulação; a função de envio utiliza Nodemailer com versão fixa.

```powershell
npm ci
npm run dev
```

Abra http://127.0.0.1:3001/. Reinicie o servidor após editar os arquivos. A prévia simula o envio, sem guardar contatos ou enviar e-mails reais.

```powershell
npm run check
```

Executa os testes e gera `dist/`, verificando os links locais. Apenas `dist/` é publicada no GitHub Pages.

## Estrutura

- `public/`: folder, página de inscrição, estilos, scripts e imagens.
- `site.config.json`: domínio e URL pública do serviço de e-mail.
- `email-service/`: função que envia o e-mail pelo Brevo, sem banco de dados.
- `scripts/`: build e prévia local.
- `tests/`: testes com envio simulado.
- `.github/workflows/pages.yml`: publicação das páginas no GitHub Pages.
- `docs/`: instruções de publicação e envio de e-mail.

## Envio de inscrição

1. O visitante preenche nome, e-mail, WhatsApp e empresa opcional.
2. A função valida os dados e envia uma única mensagem para `info@se7ti.com.br`.
3. A confirmação aparece quando o Brevo aceita o envio. Se houver falha, os campos continuam preenchidos para tentar novamente.

O e-mail inclui os dados preenchidos e permite responder diretamente ao interessado. Não há pagamento, matrícula automática ou e-mail automático ao visitante.

A chave do Brevo fica exclusivamente na função de envio. O GitHub Pages hospeda as páginas, mas não executa funções de servidor. Foi incluído um adaptador para Cloudflare Workers que não utiliza banco de dados, KV ou listas de contatos. Os dados são processados durante a requisição e encaminhados ao provedor de e-mail.

## Publicar

Veja [PUBLICACAO.md](docs/PUBLICACAO.md) e [INSCRICOES.md](docs/INSCRICOES.md).

**Configuração:** páginas publicadas no GitHub Pages e função SMTP implantada em `https://se7ti-inscricao-togaf.hadeliane.workers.dev`. A chave exclusiva fica criptografada na Cloudflare, sem acesso à API de contatos. O recebimento do e-mail de teste foi confirmado pela responsável em 17/12/2026.

Os testes automatizados não enviam mensagens reais. O aceite SMTP não comprova entrega na caixa postal; a entrega do teste de integração é conferida nos registros do Brevo.

## WhatsApp internacional

O formulário utiliza `intl-tel-input` 29.5.13, com arquivos e bandeiras hospedados no próprio site, sem CDN ou consulta de localização. O Brasil é a seleção inicial; Brasil, Angola, Moçambique e Portugal aparecem primeiro. A pesquisa aceita nomes em português e DDI, mantendo os demais países disponíveis.

O número é formatado conforme o país e enviado no padrão E.164 (por exemplo, `+244923123456` ou `+258821234567`). A validação não confirma a existência de uma conta no WhatsApp. Não há gravação de contatos em banco: o serviço continua encaminhando a solicitação exclusivamente por e-mail.

Para testar o componente em navegador, com telas de 360, 390, 768 e 1280 pixels:

```powershell
npx playwright install chromium
npm run test:browser
```

Os testes iniciam uma prévia na porta 3012 e verificam busca por nome/DDI, números de Brasil, Angola, Moçambique, Portugal e EUA, transmissão em E.164, erros e largura do campo. Os envios são simulados localmente. Capturas ficam em `test-artifacts/`, fora da publicação.

Para atualizar a biblioteca, altere a versão fixa da dependência, execute `npm run vendor:phone` e repita `npm run check` e `npm run test:browser`. Inclua `public/vendor/intl-tel-input/` (inclusive a licença MIT) na atualização do repositório.
