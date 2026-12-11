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
