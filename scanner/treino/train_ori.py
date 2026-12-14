# Rede pequena: pedaço 80x80 de texto -> giro (0, 90, 180, 270).
import sys, time, numpy as np, jax, jax.numpy as jnp, optax
CH = [8, 16, 24, 32]

def conv_init(key, cin, cout):
    return {'w': jax.random.normal(key, (3, 3, cin, cout)) * np.sqrt(2.0 / (9 * cin)), 'b': jnp.zeros((cout,))}

def init(key):
    ks = iter(jax.random.split(key, 16)); p = {}; cin = 1
    for i, c in enumerate(CH):
        p[f'c{i}'] = conv_init(next(ks), cin, c); cin = c
    p['fc'] = {'w': jax.random.normal(next(ks), (cin, 4)) * np.sqrt(1.0 / cin), 'b': jnp.zeros((4,))}
    return p

def conv(x, l):
    return jax.lax.conv_general_dilated(x, l['w'], (1, 1), 'SAME', dimension_numbers=('NHWC', 'HWIO', 'NHWC')) + l['b']

def pool(x):
    return jax.lax.reduce_window(x, -jnp.inf, jax.lax.max, (1, 2, 2, 1), (1, 2, 2, 1), 'VALID')

def norm(x):
    m = x.mean((1, 2, 3), keepdims=True); s = x.std((1, 2, 3), keepdims=True)
    return (x - m) / (s + 8.0)

def forward(p, x):
    x = norm(x)
    for i in range(len(CH)):
        x = pool(jax.nn.relu(conv(x, p[f'c{i}'])))
    x = x.mean((1, 2))
    return x @ p['fc']['w'] + p['fc']['b']

def loss_fn(p, x, y):
    return optax.softmax_cross_entropy_with_integer_labels(forward(p, x), y).mean()

def acc(p, X, Y):
    f = jax.jit(forward); ok = 0
    for i in range(0, len(X), 500):
        z = np.asarray(f(p, jnp.asarray(X[i:i+500, ..., None], jnp.float32)))
        ok += (z.argmax(1) == Y[i:i+500]).sum()
    return ok / len(X)

if __name__ == '__main__':
    steps = int(sys.argv[1]); outp = sys.argv[2]
    t = np.load(sys.argv[3]); v = np.load(sys.argv[4])
    X, Y, Xv, Yv = t['X'], t['Y'], v['X'], v['Y']
    p = init(jax.random.PRNGKey(0))
    sched = optax.warmup_cosine_decay_schedule(0, 3e-3, 200, steps, 1e-5)
    opt = optax.adamw(sched, weight_decay=1e-4); st = opt.init(p)
    @jax.jit
    def step(p, st, x, y):
        l, g = jax.value_and_grad(loss_fn)(p, x, y)
        u, st = opt.update(g, st, p); return optax.apply_updates(p, u), st, l
    rng = np.random.default_rng(0); t0 = time.time(); B = 128
    for s in range(1, steps + 1):
        i = rng.integers(0, len(X), B)
        p, st, l = step(p, st, jnp.asarray(X[i, ..., None], jnp.float32), jnp.asarray(Y[i]))
        if s % 500 == 0 or s == steps:
            print(s, 'loss %.4f' % l, 'val %.4f' % acc(p, Xv, Yv), '%.0fs' % (time.time() - t0), flush=True)
            np.savez(outp, p=jax.tree_util.tree_map(np.asarray, p))
