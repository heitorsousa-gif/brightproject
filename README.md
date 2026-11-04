# Bomba Sandero

App de celular para controlar os abastecimentos de um Renault Sandero 2011 1.0 16V Hi-Flex e
conferir se o consumo está de acordo com a ficha técnica.

## O que ele faz

- Registra cada abastecimento: quanto pagou, preço por litro, combustível, quanto tinha no tanque
  e os km rodados até o marcador chegar em 1 palito (zerando o contador parcial ao abastecer).
  Rodar até a reserva força a bomba de combustível, por isso o ponto de parada é 1 palito.
- Calcula o consumo assim: litros gastos = litros colocados + o que tinha no tanque − o que sobra com
  1 palito (8 L por padrão, ajustável em Ajustes). Km/l = km até 1 palito ÷ litros gastos.
  Registros antigos, feitos até a reserva, continuam calculados com o nível da reserva (5 L).
- O km pode ser informado depois, direto na tela Início, quando chegar em 1 palito.
- Mostra média dos últimos 3 tanques, média geral, custo por km, gasto do mês e quanto custa encher o tanque.
- Compara com a ficha do carro e diz se está dentro do esperado, com dicas do que verificar quando cai.
- Diz se compensa etanol ou gasolina usando o km/l que o seu carro fez com cada combustível.
- Backup em texto (copiar e restaurar).

## Ficha de referência usada

| Consumo (km/l) | Cidade | Estrada |
|---|---|---|
| Gasolina | 12,1 | 13,0 |
| Etanol | 8,0 | 8,8 |

Tanque de 50 litros. Valores declarados para o Sandero Expression 1.0 16V Hi-Flex, medidos pelo
método antigo (antes da etiquetagem Inmetro atual), que costuma ficar 10% a 15% acima do consumo real.
Por isso o app considera normal a partir de 85% da ficha, atenção entre 75% e 85% e abaixo disso
recomenda revisão. Todos os valores podem ser ajustados na aba **Carro**.

## APK para Android

O workflow `.github/workflows/apk.yml` compila o APK a cada mudança em `src/`, `android/` ou `build.py`
e publica em **Releases** do repositório (arquivo `BombaSandero.apk`). Também dá para rodar na mão
em Actions > APK Android > Run workflow.

O APK é uma WebView que abre a mesma página do app, com a fonte embutida para funcionar sem internet.
Os dados ficam salvos no celular. Todas as versões são assinadas com a mesma chave
(`android/app/bomba.keystore`), então uma versão nova instala por cima da anterior sem apagar nada.

## Estrutura

- `src/app.html`: código do app (HTML, CSS e JS em um arquivo, sem dependências).
- `build.py`: gera `docs/index.html` com manifest e service worker para instalar no celular.
- `docs/`: versão pronta para hospedar (GitHub Pages, Netlify etc.).
- `android/`: projeto Android do APK (`build.py` gera `android/app/src/main/assets/index.html`).

Depois de mudar `src/app.html`, rode `python3 build.py`.

## Instalar no celular

1. Hospede a pasta `docs/` (no GitHub: Settings > Pages > branch, pasta `/docs`).
2. Abra o endereço no celular.
3. Android (Chrome): menu > **Instalar app** / **Adicionar à tela inicial**.
   iPhone (Safari): compartilhar > **Adicionar à Tela de Início**.

Os dados ficam salvos no próprio aparelho (localStorage). Use o backup na aba Histórico de vez em quando.
