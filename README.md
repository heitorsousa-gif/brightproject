# Bomba Sandero

App de celular para controlar os abastecimentos de um Renault Sandero 2011 1.0 16V Hi-Flex e
conferir se o consumo está de acordo com a ficha técnica.

## O que ele faz

- Registra cada abastecimento: quanto pagou, preço por litro, combustível, quanto tinha no tanque
  e os km rodados até a reserva acender (zerando o contador parcial ao abastecer).
- Calcula o consumo assim: litros gastos = litros colocados + o que tinha no tanque − o que fica quando
  a reserva acende (5 L por padrão, ajustável). Km/l = km até a reserva ÷ litros gastos.
- O km pode ser informado depois, direto na tela Resumo, quando a reserva acender.
- Também aceita o método do tanque cheio com hodômetro, para tirar a prova de vez em quando.
- Mostra média dos últimos 3 tanques, média geral, custo por km, gasto do mês e quanto custa encher o tanque.
- Compara com a ficha do carro e diz se está dentro do esperado, com dicas do que verificar quando cai.
- Calculadora de etanol ou gasolina que usa o km/l medido de cada combustível (ou a ficha, se ainda
  não houver medição), a temperatura de Teresina (Open-Meteo ao vivo na versão instalável; máxima típica
  do mês quando não há acesso) e uma estimativa de evaporação no tanque.
- Calculadora de custo de viagem.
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

## Estrutura

- `src/app.html`: código do app (HTML, CSS e JS em um arquivo, sem dependências).
- `build.py`: gera `docs/index.html` com manifest e service worker para instalar no celular.
- `docs/`: versão pronta para hospedar (GitHub Pages, Netlify etc.).

Depois de mudar `src/app.html`, rode `python3 build.py`.

## Instalar no celular

1. Hospede a pasta `docs/` (no GitHub: Settings > Pages > branch, pasta `/docs`).
2. Abra o endereço no celular.
3. Android (Chrome): menu > **Instalar app** / **Adicionar à tela inicial**.
   iPhone (Safari): compartilhar > **Adicionar à Tela de Início**.

Os dados ficam salvos no próprio aparelho (localStorage). Use o backup na aba Histórico de vez em quando.
