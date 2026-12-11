# Exemplos reais do SmartDoc 2015 (CC BY 4.0): recortes em pé 3:4 em volta da folha.
import sys, gzip, csv, numpy as np, io
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from multiprocessing import Pool
SD = '/tmp/claude-0/s/457794182039/scratchpad/smartdoc/x/'
OW, OH = 96, 128

rows = list(csv.DictReader(gzip.open(SD + 'metadata.csv.gz', 'rt')))

def work(args):
    seed, row = args
    r = np.random.default_rng(seed)
    im = Image.open(SD + row['image_path']).convert('RGB')
    q = [(float(row[k + '_x']), float(row[k + '_y'])) for k in ('tl', 'tr', 'br', 'bl')]
    xs = [p[0] for p in q]; ys = [p[1] for p in q]
    qh = max(ys) - min(ys)
    # altura do recorte: folha ocupando de 55% a 115% da altura
    ch = qh / r.uniform(0.55, 1.15)
    cw = ch * 3 / 4
    cx = (min(xs) + max(xs)) / 2 + r.normal(0, 0.06) * cw
    cy = (min(ys) + max(ys)) / 2 + r.normal(0, 0.06) * ch
    box = (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)
    c = Image.new('RGB', (int(cw), int(ch)), tuple(int(v) for v in r.integers(0, 255, 3)))
    c.paste(im, (int(-box[0]), int(-box[1])))
    qq = [(x - int(box[0]), y - int(box[1])) for x, y in q]
    if r.random() < 0.5:
        c = c.transpose(Image.FLIP_LEFT_RIGHT); qq = [(c.width - x, y) for x, y in qq]
    sx, sy = OW / c.width, OH / c.height
    a = np.asarray(c.resize((OW * 3, OH * 3), Image.BOX)).astype(float)
    a *= r.uniform(0.7, 1.15); a = (a - 128) * r.uniform(0.8, 1.15) + 128
    a *= np.array([r.uniform(0.9, 1.1), 1, r.uniform(0.85, 1.1)])
    img = Image.fromarray(np.clip(a, 0, 255).astype('uint8')).resize((OW, OH), Image.BOX)
    buf = io.BytesIO(); img.save(buf, 'JPEG', quality=int(r.integers(50, 95))); buf.seek(0)
    m = Image.new('L', (OW * 4, OH * 4), 0)
    ImageDraw.Draw(m).polygon([(x * sx * 4, y * sy * 4) for x, y in qq], fill=255)
    return np.asarray(Image.open(buf).convert('RGB')), np.asarray(m.resize((OW, OH), Image.BOX))

if __name__ == '__main__':
    step = int(sys.argv[1]); out = sys.argv[2]; bgs = sys.argv[3].split(',')
    sel = [row for row in rows if row['bg_name'] in bgs][::step]
    with Pool(int(sys.argv[4]) if len(sys.argv) > 4 else 4) as p:
        res = p.map(work, list(enumerate(sel)), chunksize=16)
    X = np.stack([a for a, _ in res]); Y = np.stack([b for _, b in res])
    np.savez_compressed(out, X=X, Y=Y)
    print(X.shape, Y.mean() / 255)
