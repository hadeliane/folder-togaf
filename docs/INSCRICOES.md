# Configurar o envio por e-mail

A função em `email-service/` recebe a solicitação e chama somente a API transacional do Brevo. O destino é fixo: **info@se7ti.com.br**. Não há banco, armazenamento de contatos, histórico de inscrições ou recuperação posterior pelo site; as solicitações chegam à caixa de e-mail.

## Publicar a função

O adaptador `email-service/worker.js` está preparado para Cloudflare Workers, separado da hospedagem estática no GitHub Pages. Ele usa apenas as APIs padrão de requisição e resposta e não configura armazenamento.

No painel Cloudflare Workers, crie o serviço `se7ti-inscricao-togaf` e implante o código usando `email-service/wrangler.jsonc` como configuração. Para implantação pela CLI Wrangler, a partir da pasta `email-service`, use a opção `deploy` de uma versão oficial instalada. A configuração não exige mover o DNS do domínio do Wix; a função pode usar o endereço `workers.dev` atribuído pela Cloudflare.

Configure no serviço:

| Variável | Valor |
| --- | --- |
| `ALLOWED_ORIGINS` | `https://curso-togaf.se7ti.com.br` |
| `EMAIL_FROM` | Nome e endereço de um remetente verificado no Brevo |
| `BREVO_API_KEY` | Chave transacional do Brevo, cadastrada como segredo |

Não coloque a chave em `site.config.json`, no HTML ou no GitHub. O destinatário não é aceito do navegador: a função sempre envia para `info@se7ti.com.br`. O campo Reply-To usa o e-mail do interessado para facilitar a resposta.

Copie a URL HTTPS atribuída ao Worker para `apiBaseUrl` em `site.config.json`, sem adicionar `/solicitar-inscricao` ao final. Esse caminho é definido separadamente em `enrollmentEndpoint`. Depois execute `npm run check` e publique novamente as páginas.

Para testar pela URL provisória do GitHub Pages, acrescente `https://hadeliane.github.io` às origens permitidas, separado por vírgula. CORS não equivale a autenticação e não impede chamadas de outros clientes.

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
