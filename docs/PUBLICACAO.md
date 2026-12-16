# Publicar o Hotsite

## GitHub

1. Crie na conta `hadeliane` um repositório novo, por exemplo `se7ti-hotsite-curso-togaf`. Use um repositório público se estiver no plano gratuito do Pages.
2. Envie esta pasta, incluindo `.github/`, `public/`, `scripts/`, `tests/`, `email-service/`, `package.json`, `package-lock.json` e `site.config.json`. Não envie `.env`, `node_modules/` ou `dist/`.
3. Em **Settings → Pages → Source**, selecione **GitHub Actions**.
4. Execute **Actions → Publicar Hotsite → Run workflow**, caso o push inicial tenha ocorrido antes de habilitar Pages.
5. Confirme os jobs de build e deploy. O workflow testa o projeto e publica somente `dist/`; PRs apenas validam.
6. Em **Settings → Pages → Custom domain**, salve `curso-togaf.se7ti.com.br` antes de alterar o DNS.

Com GitHub Actions, o arquivo `CNAME` não configura sozinho o domínio: **Custom domain** continua obrigatório.

Se usar Git pela linha de comando, depois de criar o repositório vazio:

```powershell
git init -b main
git add .
git commit -m "Preparar Hotsite do curso TOGAF"
git remote add origin https://github.com/hadeliane/se7ti-hotsite-curso-togaf.git
git push -u origin main
```

Substitua o nome na URL se escolher outro. Também é possível publicar esta pasta pelo GitHub Desktop.

## Wix

Em **Domínios → se7ti.com.br → Gerenciar registros DNS**, configure:

| Campo | Valor |
| --- | --- |
| Tipo | CNAME |
| Nome/host | `curso-togaf` |
| Destino/valor | `hadeliane.github.io` |

O destino não leva `https://`, nome do repositório ou caminho de página. Revise qualquer registro existente para o mesmo host antes de substituí-lo. O ajuste é somente do subdomínio `curso-togaf`.

Se o DNS for administrado em outro provedor, faça o ajuste naquele provedor. Após a verificação DNS no GitHub, habilite **Enforce HTTPS**. A propagação e a emissão do certificado podem levar algum tempo.

## Conferência

Antes de divulgar, conclua [a configuração do backend](INSCRICOES.md). GitHub Pages hospeda os arquivos estáticos; uma função separada encaminha a solicitação por e-mail, sem banco de dados.

- A raiz `https://curso-togaf.se7ti.com.br/` abre o folder.
- Os botões levam à inscrição; imagens e estilos carregam em computador e celular.
- Uma solicitação de teste autorizada chega ao e-mail `info@se7ti.com.br`. Confira a entrega no Brevo e no destinatário.

Para atualizar o site, edite os arquivos, execute `npm run check` e envie para `main`.

## Referências oficiais

- [Workflow do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
- [Domínio personalizado no Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
- [Subdomínio Wix para recurso externo](https://support.wix.com/en/article/connecting-a-subdomain-to-an-external-resource).
