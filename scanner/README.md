# Scanner de Livros (APK Android)

App para digitalizar livros didáticos inteiros (200 a 300 páginas) com o celular, de graça,
sem limite de capturas e sem perder fotos. Gera PDF leve e legível e envia direto para o
Google Drive pelo menu de compartilhar do Android.

## Por que não perde fotos

- Cada foto é gravada no armazenamento interno do app **no momento em que é tirada**,
  antes de o contador subir. Se o app fechar, o celular travar ou a bateria acabar,
  o que já foi contado está salvo.
- Com o app aberto, a tela fica sempre ligada (não bloqueia no meio da digitalização).
- Ao reabrir, o livro continua de onde parou.

## Instalar no celular

1. Baixe o arquivo `scanner-livros.apk`:
   - na aba **Actions** do repositório, abra a execução mais recente de
     "Gerar APK Android" e baixe `scanner-livros-apk` (vem dentro de um .zip), ou
   - na página **Releases** do repositório (publicada automaticamente a cada
     atualização da branch `main`).
2. Abra o arquivo no celular. O Android vai pedir para permitir "instalar apps desta
   fonte" (Chrome, Arquivos ou Drive, conforme onde você abriu). Permita e instale.
3. Na primeira foto, permita o uso da câmera.

Para atualizar, instale o APK novo por cima do antigo: as fotos são mantidas.
**Não desinstale** o app nem use "Limpar dados" antes de exportar o PDF, porque isso
apaga as fotos guardadas.

## Usar

1. **Novo livro**: dê um nome (ex.: "DIA Lab 6º e 7º ano"). Dá para voltar a ele outro dia.
2. **Fotografar**: celular no suporte, livro bem iluminado. O contorno verde mostra a
   página detectada. Toque no botão grande.
   - **Automático**: tira a foto sozinho quando você vira a página e a imagem para.
   - **Por tempo**: uma foto a cada X segundos.
   - **Página dupla**: fotografa o livro aberto e separa esquerda e direita.
3. **Revisar**: miniaturas já tratadas. Toque numa página para ver em tamanho real,
   apagar, refazer, girar, mudar de posição ou inserir páginas esquecidas.
4. **PDF**: gera o arquivo (em partes de até 45 MB, ajustável) e toque em
   **Compartilhar > Drive**.

## Tratamento da imagem

Tudo roda no próprio celular, sem internet:

- detecção da página e correção de perspectiva (OpenCV);
- remoção de sombras e de luz desigual, papel branco e texto escuro, preservando as
  ilustrações coloridas;
- nitidez leve e compressão JPEG.

Filtros: **Colorido realçado** (padrão), **Cinza nítido**, **Preto e branco** e
**Original**. Qualidade: Leve (1700 px), Normal (2200 px) e Alta (2800 px) no lado maior.
Com a qualidade Normal, uma página fica em torno de 250 a 400 KB.

As fotos originais ficam guardadas (reduzidas a 3000 px), então mudar o filtro ou a
qualidade depois refaz o tratamento sem precisar fotografar de novo.

## Estrutura

```
scanner/
  www/                 app (HTML, CSS, JS) que roda dentro do APK
    app.js             telas, câmera, captura automática, revisão, exportação
    db.js              armazenamento (IndexedDB, gravação com durabilidade "strict")
    worker.js          tratamento de imagem em segundo plano (OpenCV)
    pdf.js             gerador de PDF que embute os JPEG sem recomprimir
    vendor/            OpenCV.js 4.12 (Apache 2.0) e Capacitor
  android/             projeto Android (Capacitor)
  capacitor.config.json
  package.json
```

O APK é compilado pelo GitHub Actions (`.github/workflows/apk-android.yml`) a cada push
que altera `scanner/`. Para compilar localmente: Node 24, JDK 21 e Android SDK, depois
`npm ci && npm run apk` dentro de `scanner/`.

A chave de assinatura (`android/app/scanner-livros.keystore`) fica no repositório de
propósito: toda versão sai assinada com a mesma chave, o que permite atualizar o app
sem desinstalar (e sem perder fotos). Serve para uso pessoal. Para publicar na Play
Store, crie uma chave própria e guarde fora do repositório.

A pasta `www/` também funciona como site (PWA) aberto pelo navegador em HTTPS, mas o
uso recomendado é o APK.
