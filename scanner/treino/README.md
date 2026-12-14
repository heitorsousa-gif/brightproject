# Treino da rede que acha a página

Scripts usados para treinar `www/pagenet.bin` (U-Net pequena, entrada 96x128, saída: máscara da página).

- `gen_train.py`: gera fotos sintéticas (páginas do livro e páginas desenhadas sobre parede,
  mesa, teclado, com mão, sombra, página vizinha, desfoque e ruído) e usa as fotos reais com variações.
- `gen_smartdoc.py`: recortes do SmartDoc 2015 (CC BY 4.0, créditos no README principal).
- `train.py`: treino em JAX (CPU). Ex.: `python train.py 6000 net.npz dados.npz val.npz`
- `export.py`: converte os pesos para o formato do app (float16).
- `eval_real.py`: mede a região acertada (IoU) nas fotos reais e variações.

Os caminhos das pastas de dados estão fixos no começo de cada script; ajuste antes de rodar.
Dependências: `pip install jax optax numpy pillow`.

## Rede de orientação do texto (`www/orinet.bin`)

Pedaço de 80x80 da página (cinza) -> giro do texto (0, 90, 180 ou 270 graus). O app usa até 48
pedaços por página dupla e só gira quando a maioria concorda.

- `gen_ori.py`: pedaços de texto das páginas do livro do 6º e 7º ano, em escala, contraste,
  desfoque e inclinação variados, nos 4 giros. Uma em cada 5 páginas fica de fora para validação.
- `train_ori.py`: treino. Ex.: `python train_ori.py 6000 ori.npz ori_train.npz ori_val.npz`
- `export_ori.py`: converte para o formato do app.
- `eval_ori.py`: decisão por página, como no app (páginas de validação e páginas duplas deitadas).
