# Gera exemplos de treino: foto (96x128) + máscara da página alvo.
import sys, json, glob, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from multiprocessing import Pool
import io

SP = '/tmp/claude-0/s/457794182039/scratchpad/'
OW, OH = 96, 128          # saída
CW, CH = 360, 480         # tela de composição
HOLD_TEX = {'im-001.jpg', 'im-002.jpg', 'im-003.jpg', 'im-004.jpg', 'im-005.jpg', 'im-014.jpg', 'im-015.jpg'}

def coeffs(src, dst):
    A = []; B = []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()

def warp_to(img, dst, size):
    pw, ph = img.size
    c = coeffs([(0, 0), (pw, 0), (pw, ph), (0, ph)], dst)
    w = img.transform(size, Image.PERSPECTIVE, c, Image.BILINEAR)
    m = Image.new('L', (pw, ph), 255).transform(size, Image.PERSPECTIVE, c, Image.BILINEAR)
    return w, m

def load_textures(real_ids):
    tex = []
    for f in sorted(glob.glob(SP + 'user/im-*.jpg')):
        if f.split('/')[-1] in HOLD_TEX: continue
        im = Image.open(f).convert('RGB')
        k = 400 / im.height
        tex.append(im.resize((max(8, int(im.width * k)), 400)))
    lab = json.load(open(SP + 'labels_u.json'))
    for i in real_ids:
        im = Image.open(SP + 'h2/test/u_%d.jpg' % i).convert('RGB')
        q = lab['u_%d.jpg@full' % i]
        W, H = im.size
        dst = [(x * W, y * H) for x, y in q]
        c = coeffs(dst, [(0, 0), (300, 0), (300, 400), (0, 400)])
        tex.append(im.transform((300, 400), Image.PERSPECTIVE, c, Image.BILINEAR))
    return tex

def bg_patches(real_ids):
    out = []
    lab = json.load(open(SP + 'labels_u.json'))
    for i in real_ids:
        im = Image.open(SP + 'h2/test/u_%d.jpg' % i).convert('RGB')
        W, H = im.size
        q = lab['u_%d.jpg@full' % i]
        top = min(y for _, y in q[:2]) * H
        bot = max(y for _, y in q[2:]) * H
        if top > 0.12 * H: out.append(im.crop((0, 0, W, int(top * 0.9))))
        if bot < 0.9 * H: out.append(im.crop((0, int(bot + 0.02 * H), W, H)))
    for f in [SP + 'test/clutter.jpg']:
        try: out.append(Image.open(f).convert('RGB'))
        except Exception: pass
    return out

def rcol(r, lo, hi):
    return tuple(int(v) for v in r.integers(lo, hi, 3))

def synth_page(r):
    w, h = 300, 400
    kind = r.random()
    if kind < 0.25:   # capa / página colorida em degradê
        a = np.zeros((h, w, 3)); c1 = np.array(rcol(r, 40, 255)); c2 = np.array(rcol(r, 40, 255))
        t = (np.linspace(0, 1, w)[None, :] * r.random() + np.linspace(0, 1, h)[:, None] * r.random())
        t = t / max(1e-6, t.max())
        a = c1 * (1 - t[..., None]) + c2 * t[..., None]
        im = Image.fromarray(a.astype('uint8'))
        if r.random() < 0.6:
            d = ImageDraw.Draw(im)
            cx, cy, rr = r.integers(50, 250), r.integers(80, 320), r.integers(30, 120)
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=rcol(r, 60, 255))
            im = im.filter(ImageFilter.GaussianBlur(r.uniform(0, 12)))
    else:
        base = rcol(r, 215, 256) if r.random() < 0.6 else tuple(int(v) for v in np.clip(np.array(rcol(r, 190, 245)) + r.integers(-10, 10, 3), 0, 255))
        im = Image.new('RGB', (w, h), base)
    d = ImageDraw.Draw(im)
    ink = rcol(r, 10, 90)
    y = r.integers(15, 40)
    m = r.integers(15, 35)
    cols = 1 if r.random() < 0.5 else 2
    while y < h - 20:
        t = r.random()
        if t < 0.08:   # régua
            d.line([(m, y), (w - m, y)], fill=ink, width=1); y += 8
        elif t < 0.18:  # bloco colorido
            bh = r.integers(20, 90)
            d.rounded_rectangle([m, y, w - m, min(h - 10, y + bh)], radius=int(r.integers(0, 10)), fill=rcol(r, 120, 250), outline=ink if r.random() < 0.3 else None)
            y += bh + 8
        elif t < 0.25:  # título
            d.rectangle([m + r.integers(0, 60), y, m + r.integers(80, 200), y + 9], fill=rcol(r, 20, 230)); y += 18
        else:
            cw = (w - 2 * m) // cols
            for c in range(cols):
                x0 = m + c * cw
                x1 = x0 + int(cw * r.uniform(0.6, 0.95))
                d.line([(x0, y), (x1, y)], fill=ink, width=2)
            y += r.integers(6, 10)
    return im

def keyboard(r, W, H):
    bg = Image.new('RGB', (W, H), rcol(r, 30, 80)); d = ImageDraw.Draw(bg)
    ks = int(r.integers(18, 40))
    for yy in range(0, H, ks):
        for xx in range(-ks, W, ks):
            o = (yy // ks % 2) * ks // 3
            d.rounded_rectangle([xx + o + 2, yy + 2, xx + o + ks - 3, yy + ks - 3], radius=3, fill=rcol(r, 15, 45), outline=rcol(r, 70, 110))
    return bg

def make_bg(r, bgp):
    W, H = CW, CH
    t = r.random()
    if t < 0.35 and bgp:
        p = bgp[r.integers(len(bgp))]
        x0 = r.integers(0, max(1, p.width // 3)); y0 = r.integers(0, max(1, p.height // 3))
        bg = p.crop((x0, y0, p.width - r.integers(0, max(1, p.width // 3)), p.height - r.integers(0, max(1, p.height // 3)))).resize((W, H))
        if r.random() < 0.5: bg = bg.transpose(Image.FLIP_LEFT_RIGHT)
    elif t < 0.8:
        wall = np.array(rcol(r, 150, 250), float)
        if r.random() < 0.6: wall = np.array([1, 0.93, 0.82]) * r.uniform(170, 250)
        a = np.ones((H, W, 3)) * wall
        a *= (1 - r.uniform(0, 0.25) * np.linspace(0, 1, H)[:, None, None] - r.uniform(-0.1, 0.1) * np.linspace(-1, 1, W)[None, :, None])
        bg = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
        if r.random() < 0.85:  # mesa
            y = int(r.uniform(0.45, 1.05) * H)
            d = ImageDraw.Draw(bg)
            if r.random() < 0.25:
                kb = keyboard(r, W, H); bg.paste(kb.crop((0, 0, W, H - y)) if H - y > 0 else kb, (0, y))
            else:
                d.polygon([(0, y + r.integers(-20, 20)), (W, y + r.integers(-20, 20)), (W, H), (0, H)], fill=rcol(r, 30, 200))
    else:
        bg = keyboard(r, W, H) if r.random() < 0.5 else Image.new('RGB', (W, H), rcol(r, 0, 255))
    d = ImageDraw.Draw(bg)
    for _ in range(r.integers(0, 4)):  # objetos
        x, y = r.integers(-50, W), r.integers(-50, H)
        d.rectangle([x, y, x + r.integers(20, 160), y + r.integers(20, 160)], fill=rcol(r, 0, 255))
    return bg

def rand_quad(r, cx, cy, w, h, ang, persp):
    pts = np.array([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]])
    c, s = np.cos(ang), np.sin(ang)
    pts = pts @ np.array([[c, s], [-s, c]])
    pts += r.normal(0, persp, pts.shape) * np.array([w, h])
    return [(float(cx + x), float(cy + y)) for x, y in pts]

def hand(r, d, quad):
    i = r.integers(4)
    a, b = quad[i], quad[(i + 1) % 4]
    t = r.random()
    x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
    rr = r.integers(15, 45)
    col = (int(r.integers(120, 230)), int(r.integers(80, 170)), int(r.integers(60, 140)))
    d.ellipse([x - rr, y - rr * 1.6, x + rr, y + rr * 1.6], fill=col)

def finish(r, img):
    a = np.asarray(img).astype(float)
    H, W = a.shape[:2]
    gx = np.linspace(-1, 1, W)[None, :]; gy = np.linspace(-1, 1, H)[:, None]
    a *= (1 + r.uniform(-0.25, 0.15) * gx + r.uniform(-0.25, 0.15) * gy)[..., None]
    if r.random() < 0.4:  # sombra
        sx, sy, sr = r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(0.3, 1.2)
        a *= (1 - r.uniform(0.1, 0.45) * np.exp(-((gx - sx) ** 2 + (gy - sy) ** 2) / sr ** 2))[..., None]
    a *= r.uniform(0.55, 1.15)
    a = (a - 128) * r.uniform(0.7, 1.2) + 128
    a *= np.array([r.uniform(0.9, 1.1), 1, r.uniform(0.85, 1.1)])
    a += r.normal(0, r.uniform(1, 6), a.shape)
    im = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
    if r.random() < 0.3:
        im = ImageEnhance.Color(im).enhance(r.uniform(0.5, 1.3))
    im = im.filter(ImageFilter.GaussianBlur(r.uniform(0, 1.6)))
    im = im.resize((OW, OH), Image.BOX)
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=int(r.integers(40, 95))); buf.seek(0)
    return np.asarray(Image.open(buf).convert('RGB'))

def synth(seed, tex, bgp):
    r = np.random.default_rng(seed)
    bg = make_bg(r, bgp)
    W, H = CW, CH
    page = tex[r.integers(len(tex))] if r.random() < 0.6 else synth_page(r)
    if r.random() < 0.3: page = page.transpose(Image.FLIP_LEFT_RIGHT)
    ar = r.uniform(0.66, 0.8)
    spread = r.random() < 0.18
    hh = r.uniform(0.45, 1.15) * H
    ww = hh * ar
    if spread: ww *= 2; hh = min(hh, W * 1.05 / ar / 2 * 1.0) if ww > W * 1.1 else hh; ww = hh * ar * 2
    cx = W / 2 + r.normal(0, 0.07) * W; cy = H / 2 + r.normal(0, 0.08) * H
    ang = r.normal(0, 0.06)
    q = rand_quad(r, cx, cy, ww, hh, ang, 0.025)
    mask = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(bg)
    # espessura do livro (bloco de folhas) embaixo/ao lado
    if r.random() < 0.6:
        off = r.uniform(2, 10)
        qq = [(x + r.uniform(-off, off), y + off * r.uniform(0.5, 1.5)) for x, y in q]
        d.polygon(qq, fill=rcol(r, 170, 245))
    neighbor = None
    if spread:
        p2 = tex[r.integers(len(tex))] if r.random() < 0.6 else synth_page(r)
        sp = Image.new('RGB', (page.width + p2.width, max(page.height, p2.height)))
        sp.paste(p2.resize((page.width, page.height)), (0, 0)); sp.paste(page, (page.width, 0))
        a = np.asarray(sp).astype(float); x = np.arange(sp.width)[None, :]
        a *= (1 - r.uniform(0.15, 0.5) * np.exp(-((x - page.width) / r.uniform(6, 25)) ** 2))[..., None]
        page = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
    elif r.random() < 0.35:
        # página vizinha (pedaço) ao lado, com sombra da dobra
        neighbor = True
        side = r.integers(2)
        p2 = tex[r.integers(len(tex))] if r.random() < 0.6 else synth_page(r)
        p2 = p2.resize(page.size)
        a, b, c_, dd = q
        if side == 0:  # vizinha à esquerda: espelha o quad
            v = [(a[0] - (b[0] - a[0]), a[1] - (b[1] - a[1]) * 0.0), a, dd, (dd[0] - (c_[0] - dd[0]), dd[1])]
        else:
            v = [b, (b[0] + (b[0] - a[0]), b[1]), (c_[0] + (c_[0] - dd[0]), c_[1]), c_]
        w2, m2 = warp_to(p2, v, (W, H))
        bg.paste(w2, (0, 0), m2)
    w1, m1 = warp_to(page, q, (W, H))
    bg.paste(w1, (0, 0), m1)
    if neighbor:  # sombra da dobra no encontro
        a = np.asarray(bg).astype(float)
        e0, e1 = (q[0], q[3]) if side == 0 else (q[1], q[2])
        yy, xx = np.mgrid[0:H, 0:W]
        dx, dy = e1[0] - e0[0], e1[1] - e0[1]; L = np.hypot(dx, dy)
        dist = np.abs(dy * (xx - e0[0]) - dx * (yy - e0[1])) / L
        a *= (1 - r.uniform(0.15, 0.5) * np.exp(-(dist / r.uniform(3, 12)) ** 2))[..., None]
        bg = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
    ImageDraw.Draw(mask).polygon(q, fill=255)
    d = ImageDraw.Draw(bg)
    for _ in range(r.integers(0, 3) if r.random() < 0.4 else 0):
        hand(r, d, q)
    x = finish(r, bg)
    y = np.asarray(mask.resize((OW, OH), Image.BOX))
    return x, y

def real(seed, ids, lab):
    r = np.random.default_rng(seed)
    i = ids[r.integers(len(ids))]
    im = Image.open(SP + 'h2/test/u_%d.jpg' % i).convert('RGB')
    W, H = im.size
    q = [(x * W, y * H) for x, y in lab['u_%d.jpg@full' % i]]
    # recorte/zoom aleatório mantendo proporção 3:4
    tw = W * r.uniform(0.75, 1.0) if W / H > 0.7 else W
    th = tw * 4 / 3
    if th > H: th = H; tw = th * 3 / 4
    x0 = r.uniform(min(0, W - tw), max(0, W - tw)); y0 = r.uniform(min(0, H - th), max(0, H - th))
    canvas = Image.new('RGB', (int(tw), int(th)), rcol(r, 0, 255))
    canvas.paste(im, (int(-x0), int(-y0)))
    qq = [(x - int(x0), y - int(y0)) for x, y in q]
    flip = r.random() < 0.5
    if flip:
        canvas = canvas.transpose(Image.FLIP_LEFT_RIGHT); qq = [(canvas.width - x, y) for x, y in qq]
    s = CW / canvas.width
    canvas = canvas.resize((CW, CH)); qq = [(x * s, y * s) for x, y in qq]
    mask = Image.new('L', (CW, CH), 0); ImageDraw.Draw(mask).polygon(qq, fill=255)
    return finish(r, canvas), np.asarray(mask.resize((OW, OH), Image.BOX))

G = {}
def init(real_ids):
    G['tex'] = load_textures(real_ids)
    G['bgp'] = bg_patches(real_ids)
    G['lab'] = json.load(open(SP + 'labels_u.json'))
    G['ids'] = real_ids

def work(seed):
    r = np.random.default_rng(seed + 999)
    if G['ids'] and r.random() < 0.15:
        return real(seed, G['ids'], G['lab'])
    return synth(seed, G['tex'], G['bgp'])

if __name__ == '__main__':
    n = int(sys.argv[1]); out = sys.argv[2]
    ids = [int(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 and sys.argv[3] else []
    with Pool(4, initializer=init, initargs=(ids,)) as p:
        off = int(sys.argv[4]) if len(sys.argv) > 4 else 0
        res = p.map(work, range(off, off + n), chunksize=32)
    X = np.stack([a for a, _ in res]); Y = np.stack([b for _, b in res])
    np.savez_compressed(out, X=X, Y=Y)
    print(X.shape, Y.shape, Y.mean() / 255)
