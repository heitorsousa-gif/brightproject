# IoU da máscara da rede nas fotos reais (e variações), com letterbox como no app.
import sys, json, glob, numpy as np, jax.numpy as jnp
from PIL import Image, ImageDraw
from train import forward
SP = '/tmp/claude-0/s/457794182039/scratchpad/'
p = np.load(sys.argv[1], allow_pickle=True)['p'].item()
lab = json.load(open(SP + 'labels_u.json'))
truth = json.load(open(SP + 'h2/test/truth.json'))

def prep(im):
    W, H = im.size; f = min(96 / W, 128 / H)
    nw, nh = max(1, round(W * f)), max(1, round(H * f)); ox, oy = (96 - nw) // 2, (128 - nh) // 2
    c = Image.new('RGB', (96, 128), (128, 128, 128)); c.paste(im.resize((nw, nh), Image.BOX), (ox, oy))
    return np.asarray(c), (f, ox, oy, nw, nh)

rows = []
files = []
for i in range(8):
    for v in ['', '_dark', '_blur', '_desat', '_lowc']:
        files.append((('h2/test/aug/u_%d%s.jpg' % (i, v)) if v else 'h2/test/u_%d.jpg' % i, lab['u_%d.jpg@full' % i], 'u%d%s' % (i, v)))
for k, q in truth.items():
    files.append(('h2/test/' + k, q, k[:2]))
X = []; M = []; names = []
for f, q, n in files:
    im = Image.open(SP + f).convert('RGB')
    x, (fs, ox, oy, nw, nh) = prep(im)
    W, H = im.size
    m = Image.new('L', (96, 128), 0)
    ImageDraw.Draw(m).polygon([(ox + qx * W * fs, oy + qy * H * fs) for qx, qy in q], fill=1)
    X.append(x); M.append(np.asarray(m)); names.append(n)
z = np.asarray(forward(p, jnp.asarray(np.stack(X), jnp.float32)))
M = np.stack(M).astype(bool); P = z > 0
iou = ((P & M).sum((1, 2)) + 1) / ((P | M).sum((1, 2)) + 1)
for n, v in zip(names, iou):
    if v < 0.9: print(n, round(float(v), 3))
print('mean', iou.mean().round(4), 'min', iou.min().round(3), 'n<0.9', int((iou < 0.9).sum()), 'of', len(iou))
