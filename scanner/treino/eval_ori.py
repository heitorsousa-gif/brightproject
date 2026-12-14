# Avalia a decisão por página (como no app): 48 pedaços, soma de log-prob.
import sys, glob, numpy as np, jax, jax.numpy as jnp
sys.path.insert(0, '/tmp/claude-0/s/457794182039/scratchpad/orient')
from train_ori import forward
from gen_ori import pages, inkfrac
from PIL import Image
S = '/tmp/claude-0/s/457794182039/scratchpad'
p = jax.tree_util.tree_map(jnp.asarray, np.load(sys.argv[1], allow_pickle=True)['p'].item())
fwd = jax.jit(forward)
P = 80
def decide(im):
    g = im.convert('L'); k = min(1, 1600 / max(g.size))
    if k < 1: g = g.resize((round(g.width * k), round(g.height * k)), Image.BOX)
    ink = inkfrac(g); a = np.asarray(g)
    cand = [(x, y) for y in range(0, a.shape[0] - P + 1, 56) for x in range(0, a.shape[1] - P + 1, 56)
            if 0.04 <= ink[y:y+P:2, x:x+P:2].mean() <= 0.35]
    if len(cand) < 6: return 0, None
    want = min(48, len(cand)); use = [cand[int((i + .5) * len(cand) / want)] for i in range(want)]
    X = np.stack([a[y:y+P, x:x+P] for x, y in use]).astype(np.float32)[..., None]
    z = np.asarray(fwd(p, jnp.asarray(X))); lp = jax.nn.log_softmax(z); pr = np.exp(lp)
    s = np.asarray(lp).sum(0); votes = np.bincount(pr.argmax(1), minlength=4)
    best = int(s.argmax())
    turn = best * 90 if best != 0 and votes[best] >= .5 * len(use) and votes[best] >= 2 * votes[0] else 0
    return turn, votes
fs = pages(); va = fs[::5]
items = [(f, 'val') for f in va] + [(f'{S}/livro67/fix/spread{k}.jpg', 'dupla') for k in range(6)] + [(f, 'u') for f in sorted(glob.glob(S + '/h2/test/u_*.jpg'))]
ok = 0; n = 0
for f, kind in items:
    im = Image.open(f)
    for r in range(4):
        t, v = decide(im.rotate(90 * r, expand=True))  # PIL rotate = anti-horário
        n += 1; ok += (t == 90 * r)
        if t != 90 * r: print('erro', kind, f.split('/')[-1], 'giro', 90 * r, '->', t, v)
print('acertos', ok, 'de', n)
