# Exporta os pesos para o app: cabeçalho JSON + float16.
import sys, json, struct, numpy as np
from train import CH

p = np.load(sys.argv[1], allow_pickle=True)['p'].item()
order = [f'e{i}{s}' for i in range(len(CH)) for s in 'ab'] + [f'd{i}' for i in range(len(CH) - 2, -1, -1)] + ['out']
layers = []; blobs = []; off = 0
for n in order:
    w = np.asarray(p[n]['w'], np.float32).transpose(3, 2, 0, 1)  # cout, cin, kh, kw
    b = np.asarray(p[n]['b'], np.float32)
    layers.append({'n': n, 's': list(w.shape), 'o': off})
    blobs += [w.ravel(), b]
    off += w.size + b.size
data = np.concatenate(blobs).astype(np.float16)
head = json.dumps({'ch': CH, 'in': [96, 128], 'layers': layers}).encode()
head += b' ' * ((-len(head)) % 4)
with open(sys.argv[2], 'wb') as f:
    f.write(struct.pack('<I', len(head))); f.write(head); f.write(data.tobytes())
print('params', off, 'bytes', 4 + len(head) + data.nbytes, 'max|w|', float(np.abs(data).max()))
