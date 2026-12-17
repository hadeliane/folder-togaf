# Configurar o envio por e-mail

A função em `email-service/` recebe a solicitação e envia somente por SMTP autenticado do Brevo, com TLS na porta 465. O destino é fixo: **info@se7ti.com.br**. Não há banco, armazenamento de contatos, histórico de inscrições ou recuperação posterior pelo site; as solicitações chegam à caixa de e-mail.

## Publicar a função

O adaptador `email-service/worker.js` está preparado para Cloudflare Workers, separado da hospedagem estática no GitHub Pages. Ele usa requisições HTTP e o módulo SMTP com compatibilidade Node.js, sem configurar armazenamento.

No painel Cloudflare Workers, crie o serviço `se7ti-inscricao-togaf` e implante o código usando `email-service/wrangler.jsonc` como configuração. Para implantação pela CLI Wrangler, a partir da pasta `email-service`, use a opção `deploy` de uma versão oficial instalada. A configuração não exige mover o DNS do domínio do Wix; a função pode usar o endereço `workers.dev` atribuído pela Cloudflare.

Configure no serviço:

| Variável | Valor |
| --- | --- |
| `ALLOWED_ORIGINS` | `https://curso-togaf.se7ti.com.br` |
| `EMAIL_FROM` | Nome e endereço de um remetente verificado no Brevo |
| `SMTP_USER` | Login SMTP mostrado no painel Brevo |
| `SMTP_PASSWORD` | Chave SMTP exclusiva de envio, cadastrada como segredo |

Não coloque a chave em `site.config.json`, no HTML ou no GitHub. O destinatário não é aceito do navegador: a função sempre envia para `info@se7ti.com.br`. O campo Reply-To usa o e-mail do interessado para facilitar a resposta.

A URL do Worker é `https://se7ti-inscricao-togaf.hadeliane.workers.dev`. Use esse valor em `apiBaseUrl` em `site.config.json`, sem adicionar `/solicitar-inscricao` ao final. Esse caminho é definido separadamente em `enrollmentEndpoint`. Depois execute `npm run check` e publique novamente as páginas.

Para testar pela URL provisória do GitHub Pages, acrescente `https://hadeliane.github.io` às origens permitidas, separado por vírgula. CORS não equivale a autenticação e não impede chamadas de outros clientes.

A chave SMTP permite apenas envio de mensagens; a integração não usa chave de API com acesso a contatos, modelos ou logs. O código de envio usa Nodemailer 10.6.7, com versão fixa em `email-service/package.json`. O repositório implantado na Cloudflare é `hadeliane/se7ti-inscricao-togaf`, cuja raiz corresponde à pasta `email-service/` deste projeto. Atualize-o junto com esta cópia quando alterar o envio.

## Comportamento

- Dados válidos: envia o e-mail e retorna sucesso somente após o aceite do provedor.
- Falha do provedor: retorna `EMAIL_SEND_FAILED`; os campos permanecem preenchidos.
- Falha de rede: a página informa que não conseguiu confirmar o envio.
- Campo oculto preenchido por robô: não envia e-mail.
- Origem não permitida ou dados inválidos: rejeita a requisição.

O assunto é **[Hotsite TOGAF] Nova solicitação de inscrição**. Nenhum e-mail é enviado automaticamente ao visitante. Não há reenvio automático nem cadastro em listas do Brevo.

Os testes locais usam simulação. Depois de configurar o serviço, faça um envio de teste autorizado e confira o recebimento em `info@se7ti.com.br`. A função não registra corpos de requisição em logs. O provedor processa a mensagem para realizar a entrega e pode manter seus próprios registros transacionais.

## Referências oficiais

- [Configuração do Worker](https://developers.cloudflare.com/workers/wrangler/configuration/).
- [Segredos do Worker](https://developers.cloudflare.com/workers/configuration/secrets/).
- [API transacional do Brevo](https://developers.brevo.com/reference/sendtransacemail).

## Manutenção da credencial

A chave SMTP exclusiva expira em 16/12/2027 ou após 90 dias de inatividade, conforme as regras do Brevo. Para renovar, substitua apenas o segredo `SMTP_PASSWORD` na Cloudflare. Não grave o valor em arquivos ou commits.

## Estado da implantação

O recebimento do teste real foi confirmado pela responsável em 17/12/2026. O formulário publicado está conectado à função. A conexão SMTP usa TLS na porta 465, preservando o hostname do Brevo para a conexão segura na Cloudflare. A chave fica somente no segredo `SMTP_PASSWORD`, sem acesso à API de contatos e sem persistência de contatos no projeto. Logs e traces do Worker permanecem desativados.
