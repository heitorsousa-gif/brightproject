# U-Net pequena: foto 96x128 -> máscara da página.
import sys, time, json, numpy as np, jax, jax.numpy as jnp, optax

CH = [12, 20, 28, 40, 48]

def conv_init(key, k, cin, cout):
    return {'w': jax.random.normal(key, (k, k, cin, cout)) * np.sqrt(2.0 / (k * k * cin)), 'b': jnp.zeros((cout,))}

def init(key):
    ks = iter(jax.random.split(key, 64))
    p = {}
    cin = 3
    for i, c in enumerate(CH):
        p[f'e{i}a'] = conv_init(next(ks), 3, cin, c)
        p[f'e{i}b'] = conv_init(next(ks), 3, c, c)
        cin = c
    for i in range(len(CH) - 2, -1, -1):
        p[f'd{i}'] = conv_init(next(ks), 3, cin + CH[i], CH[i])
        cin = CH[i]
    p['out'] = conv_init(next(ks), 1, cin, 1)
    return p

def conv(x, l):
    y = jax.lax.conv_general_dilated(x, l['w'], (1, 1), 'SAME', dimension_numbers=('NHWC', 'HWIO', 'NHWC'))
    return y + l['b']

def pool(x):
    return jax.lax.reduce_window(x, -jnp.inf, jax.lax.max, (1, 2, 2, 1), (1, 2, 2, 1), 'VALID')

def up(x):
    return jnp.repeat(jnp.repeat(x, 2, axis=1), 2, axis=2)

def forward(p, x):
    x = x / 255.0 - 0.5
    skips = []
    for i in range(len(CH)):
        if i: x = pool(x)
        x = jax.nn.relu(conv(x, p[f'e{i}a']))
        x = jax.nn.relu(conv(x, p[f'e{i}b']))
        skips.append(x)
    for i in range(len(CH) - 2, -1, -1):
        x = up(x)
        x = jnp.concatenate([x, skips[i]], axis=-1)
        x = jax.nn.relu(conv(x, p[f'd{i}']))
    return conv(x, p['out'])[..., 0]

def loss_fn(p, x, y):
    z = forward(p, x)
    bce = optax.sigmoid_binary_cross_entropy(z, y).mean()
    s = jax.nn.sigmoid(z)
    inter = (s * y).sum((1, 2)); den = s.sum((1, 2)) + y.sum((1, 2))
    dice = 1 - ((2 * inter + 1) / (den + 1)).mean()
    return bce + 0.5 * dice

def iou(p, X, Y):
    out = []
    f = jax.jit(forward)
    for i in range(0, len(X), 100):
        z = np.asarray(f(p, jnp.asarray(X[i:i + 100], jnp.float32)))
        m = z > 0; t = Y[i:i + 100] > 127
        out += list(((m & t).sum((1, 2)) + 1) / ((m | t).sum((1, 2)) + 1))
    return np.array(out)

if __name__ == '__main__':
    steps = int(sys.argv[1]); outp = sys.argv[2]
    trs = [np.load(f) for f in sys.argv[3].split(',')]
    vas = [np.load(f) for f in sys.argv[4].split(',')]
    X = np.concatenate([t['X'] for t in trs]); Y = (np.concatenate([t['Y'] for t in trs]) > 127).astype(np.float32)
    Xv = np.concatenate([t['X'] for t in vas]); Yv = np.concatenate([t['Y'] for t in vas])
    print('train', X.shape, 'val', Xv.shape, flush=True)
    p = init(jax.random.PRNGKey(0))
    if len(sys.argv) > 5:
        p = jax.tree_util.tree_map(jnp.asarray, np.load(sys.argv[5], allow_pickle=True)['p'].item())
    sched = optax.warmup_cosine_decay_schedule(0, 2e-3, 200, steps, 1e-5)
    opt = optax.adamw(sched, weight_decay=1e-4)
    st = opt.init(p)

    @jax.jit
    def step(p, st, x, y):
        l, g = jax.value_and_grad(loss_fn)(p, x, y)
        u, st = opt.update(g, st, p)
        return optax.apply_updates(p, u), st, l

    rng = np.random.default_rng(1)
    B = 32; t0 = time.time(); la = []
    for it in range(steps):
        idx = rng.integers(0, len(X), B)
        x = X[idx].astype(np.float32); y = Y[idx]
        fl = rng.random(B) < 0.5
        x[fl] = x[fl, :, ::-1]; y[fl] = y[fl, :, ::-1]
        p, st, l = step(p, st, jnp.asarray(x), jnp.asarray(y))
        la.append(float(l))
        if (it + 1) % 250 == 0 or it == steps - 1:
            v = iou(p, Xv, Yv)
            print(f'{it+1} loss {np.mean(la[-250:]):.4f} val mIoU {v.mean():.4f} p10 {np.percentile(v,10):.3f} {time.time()-t0:.0f}s', flush=True)
    np.savez(outp, p=jax.tree_util.tree_map(np.asarray, p))
