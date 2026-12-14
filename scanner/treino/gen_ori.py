# Pedaços 80x80 de texto em 4 giros, para a rede que acha o lado de cima.
import sys, glob, numpy as np
from PIL import Image, ImageFilter
S = '/tmp/claude-0/s/457794182039/scratchpad'
P = 80

def pages():
    fs = sorted(glob.glob(S + '/livro67/img/p-*.jpg'))
    fs = [f for f in fs if not (64 <= int(f[-7:-4]) <= 75)]
    fs += sorted(glob.glob(S + '/livro67/fix/out/s*_*.jpg'))
    return fs

def inkfrac(g):
    a = np.asarray(g, np.float32)
    bg = np.asarray(g.filter(ImageFilter.BoxBlur(20)), np.float32)
    return (a < bg - 18)

def make(files, n, seed):
    rng = np.random.default_rng(seed)
    X = np.zeros((n, P, P), np.uint8); Y = np.zeros(n, np.int32)
    per = n // len(files) + 1; k = 0
    for f in files:
        im0 = Image.open(f).convert('L')
        got = 0; tries = 0
        while got < per and k < n and tries < per * 30:
            tries += 1
            if tries % 40 == 1:
                pw = rng.uniform(650, 1250)
                s = pw / im0.width
                im = im0.resize((max(1, round(im0.width * s)), max(1, round(im0.height * s))), Image.BILINEAR)
                ink = inkfrac(im)
            R = 120
            if im.width < R + 2 or im.height < R + 2: break
            x = rng.integers(0, im.width - R); y = rng.integers(0, im.height - R)
            c = ink[y + 20:y + 100, x + 20:x + 100].mean()
            if c < 0.04 or c > 0.35: continue
            pt = im.crop((x, y, x + R, y + R))
            if rng.random() < 0.8:
                pt = pt.rotate(rng.uniform(-7, 7), resample=Image.BILINEAR, fillcolor=int(np.median(np.asarray(pt))))
            pt = pt.crop((20, 20, 100, 100))
            if rng.random() < 0.3: pt = pt.filter(ImageFilter.GaussianBlur(rng.uniform(0.3, 1.2)))
            a = np.asarray(pt, np.float32)
            a = (a - a.mean()) * rng.uniform(0.6, 1.4) + a.mean() + rng.uniform(-30, 30)
            if rng.random() < 0.4: a += rng.normal(0, rng.uniform(2, 8), a.shape)
            r = rng.integers(0, 4)
            a = np.rot90(np.clip(a, 0, 255), r)   # rot90 = anti-horário; para corrigir gira r*90 horário
            X[k] = a.astype(np.uint8); Y[k] = r; k += 1; got += 1
    idx = rng.permutation(k)
    return X[idx], Y[idx]

if __name__ == '__main__':
    fs = pages()
    va = fs[::5]; tr = [f for f in fs if f not in va]
    print('paginas treino', len(tr), 'val', len(va))
    X, Y = make(tr, 80000, 1); np.savez_compressed(S + '/orient/ori_train.npz', X=X, Y=Y); print('treino', X.shape)
    X, Y = make(va, 8000, 2); np.savez_compressed(S + '/orient/ori_val.npz', X=X, Y=Y); print('val', X.shape)
