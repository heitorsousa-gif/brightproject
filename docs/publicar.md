# Publicar o app sem custo

O app é um só para PC e celular. Depois de publicado num endereço com HTTPS, ele pode ser instalado pelo navegador e também empacotado como APK para Android. As notificações chegam pelo próprio app nos dois casos.

## 1. Endereço

A escola já é dona de `brightbee.com.br`, então criar um subdomínio não custa nada. Sugestão: **`app.brightbee.com.br`**, do mesmo jeito que já existe `chromebooks.brightbee.com.br`.

Quem cuida do domínio (a mesma pessoa que configurou o site de Chromebooks) só precisa criar um registro **CNAME** apontando `app` para o endereço que o Netlify mostrar no passo 2 (algo como `bright-bee-escola.netlify.app`). Enquanto isso não for feito, o endereço `.netlify.app` já funciona e também é gratuito.

## 2. Hospedagem no Netlify (plano gratuito)

O site de Chromebooks já está no Netlify, então use a mesma conta da escola.

1. Em **Add new site, Import an existing project**, escolha este repositório do GitHub. O Netlify reconhece o Next.js sozinho.
2. Em **Site configuration, Environment variables**, cadastre as variáveis do `.env.example`:
   - `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_LOGIN_DEMO=false`
   - `GOOGLE_SHEETS_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON`
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (gere com `npm run vapid`)
   - `CRON_SECRET` (qualquer texto longo e aleatório)
3. Em **Domain management**, adicione `app.brightbee.com.br`. O Netlify emite o certificado HTTPS de graça.
4. No Google Cloud, na credencial OAuth, inclua a URI `https://app.brightbee.com.br/api/auth/callback/google`.

O agendador dos avisos (`netlify/functions/agendador.mts`) roda a cada 5 minutos sem configuração extra. O plano gratuito tem limites mensais de uso; vale olhar o painel de uso do Netlify no primeiro mês.

**Alternativa:** Google Cloud Run, que também tem cota gratuita mensal e fica na mesma conta Google da escola. O `Dockerfile` deste repositório já serve para isso (`gcloud run deploy --source .`), com o Cloud Scheduler chamando `/api/cron/notificacoes` a cada 5 minutos e o cabeçalho `Authorization: Bearer <CRON_SECRET>`. O Google pede um cartão para abrir a conta de faturamento mesmo dentro da cota gratuita; crie um alerta de orçamento de R$ 1 para garantir.

## 3. Instalar no PC e no celular

| Aparelho | Como instalar |
|---|---|
| Computador (Windows, Mac, Chromebook) | Abrir `app.brightbee.com.br` no Chrome ou no Edge e clicar no ícone de instalar na barra de endereço. O app ganha janela e ícone próprios. |
| Android | Abrir no Chrome e tocar em **Instalar app**, ou instalar o APK (passo 4). |
| iPhone | No Safari, **Compartilhar, Adicionar à Tela de Início** (iOS 16.4 ou mais novo). |

Depois de instalar, cada pessoa abre **Avisos** e toca em **Ativar notificações** uma vez em cada aparelho.

## 4. APK para Android (gratuito)

1. Com o app já publicado, abra **https://www.pwabuilder.com**, cole `https://app.brightbee.com.br` e escolha **Android, Generate package**.
   - Package ID sugerido: `br.com.brightbee.escola`
   - Guarde o arquivo de chave (`signing.keystore`) e as senhas que ele gerar. Sem eles não dá para lançar atualizações do APK.
2. O pacote baixado traz o APK e um arquivo `assetlinks.json`. Copie dele o nome do pacote e a impressão digital SHA-256 para as variáveis do Netlify:
   - `ANDROID_PACOTE=br.com.brightbee.escola`
   - `ANDROID_SHA256=AA:BB:CC:...`
3. Publique de novo. O app passa a responder em `https://app.brightbee.com.br/.well-known/assetlinks.json`, e o APK abre em tela cheia, sem a barra do navegador.
4. Distribua o APK direto para os professores (Drive da escola, por exemplo). É gratuito; o celular pede para permitir a instalação de fontes externas.

Publicar na Play Store é opcional e tem uma taxa única de US$ 25 da conta de desenvolvedor do Google.

Como o APK abre o próprio site, toda mudança publicada no Netlify já aparece no APK. Só é preciso gerar um APK novo se mudar o nome, o ícone ou o endereço.
