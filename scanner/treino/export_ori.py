import sys, json, struct, numpy as np
sys.path.insert(0, '/tmp/claude-0/s/457794182039/scratchpad/orient')
from train_ori import CH
p = np.load(sys.argv[1], allow_pickle=True)['p'].item()
layers = []; blobs = []; off = 0
for n in [f'c{i}' for i in range(len(CH))]:
    w = np.asarray(p[n]['w'], np.float32).transpose(3, 2, 0, 1); b = np.asarray(p[n]['b'], np.float32)
    layers.append({'n': n, 's': list(w.shape), 'o': off}); blobs += [w.ravel(), b]; off += w.size + b.size
w = np.asarray(p['fc']['w'], np.float32).T  # (4, cin)
b = np.asarray(p['fc']['b'], np.float32)
layers.append({'n': 'fc', 's': [4, w.shape[1], 1, 1], 'o': off}); blobs += [w.ravel(), b]; off += w.size + b.size
data = np.concatenate(blobs).astype(np.float16)
head = json.dumps({'ch': CH, 'in': [80, 80], 'layers': layers}).encode()
head += b' ' * ((-len(head)) % 4)
with open(sys.argv[2], 'wb') as f:
    f.write(struct.pack('<I', len(head))); f.write(head); f.write(data.tobytes())
print('params', off, 'bytes', 4 + len(head) + data.nbytes)
