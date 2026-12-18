#!/usr/bin/env python3
"""Gera o livro G7 2027 em HTML (1410x2250 px por página). Render em PDF: render.js"""
import os, html
from content import L, UNITS, REVIEWS, EXTRA
from content2 import FEAT, HYP_L1, FQ
from news2 import news_spread
from refs import sections as ref_sections
from extra import CSS as XCSS
from extra7 import howto, inside, HOWTO, INSIDE
import json
CRED = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'img', 'credits.json')))

H = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(H, "g7-livro.html")

CSS = open(os.path.join(H, "fonts", "fonts.css")).read().replace("url(", "url(fonts/") + r"""
@page{size:1410px 2250px;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
:root{--ink:#16161a;--y:#f5b700;--g:#6b6658;--ln:#d9d4c5;--cr:#faf6ea}
body{font-family:Inter,sans-serif;color:var(--ink);background:#888}
.page{width:1410px;height:2250px;position:relative;overflow:hidden;background:#fff;page-break-after:always;break-after:page;margin:0 auto 40px}
@media print{body{background:#fff}.page{margin:0}}
.mono{font-family:'Space Mono',monospace}
.hd{position:absolute;top:66px;left:82px;right:82px;display:flex;justify-content:space-between;font:400 23px 'Space Mono';letter-spacing:.08em;color:var(--g);border-bottom:2px solid var(--ln);padding-bottom:16px}
.ft{position:absolute;bottom:34px;left:82px;right:82px;display:flex;justify-content:space-between;align-items:center;border-top:2px solid var(--ln);padding-top:18px;font:400 21px 'Space Mono';letter-spacing:.08em;color:var(--g)}
.ft .n{background:var(--y);color:var(--ink);font:700 26px Inter;width:70px;height:50px;display:flex;align-items:center;justify-content:center;letter-spacing:0}
.body{position:absolute;top:150px;left:82px;right:82px;bottom:130px;display:flex;flex-direction:column}
.pill{display:inline-flex;align-items:center;height:52px;padding:0 30px;border-radius:26px;font:700 23px 'Space Mono';letter-spacing:.06em}
.meta{display:flex;gap:22px;align-items:center;font:400 22px 'Space Mono';color:var(--g);letter-spacing:.1em}
h1.t{font:800 72px/1.08 Inter;letter-spacing:-.02em;margin-top:26px}
.q{font:italic 400 33px/1.35 Inter;color:var(--g);margin-top:10px}
.lab{font:700 20px 'Space Mono';letter-spacing:.15em;color:var(--g);text-transform:uppercase}
.start{margin-top:34px;padding:26px 34px 28px 44px;border-radius:20px;position:relative}
.start:before{content:"";position:absolute;left:0;top:0;bottom:0;width:14px;border-radius:20px 0 0 20px;background:var(--acc)}
.start p{font:400 29px/1.4 Inter;margin-top:10px}
.kick{display:flex;align-items:center;gap:14px;font:700 22px 'Space Mono';letter-spacing:.15em;color:var(--g)}
.kick:before{content:"";width:30px;height:8px;border-radius:4px;background:var(--acc)}
.cols{display:flex;gap:40px;margin-top:22px}
.main{flex:0 0 776px}
.side{flex:1;display:flex;flex-direction:column;gap:28px}
.rd h3{font:700 36px/1.2 Inter;margin:0 0 12px}
.rd p{font:400 28px/1.55 Inter;margin:0 0 22px}
.rd p+h3{margin-top:8px}
.rd b{font-weight:700}
.fig{background:var(--cr);border-radius:18px;padding:20px}
.fig img{width:100%;max-height:480px;object-fit:contain;display:block;border-radius:8px;background:#fff}
.fig .cap{font:italic 400 21px/1.4 Inter;margin-top:14px}
.fig .cr{font:400 15px 'Space Mono';color:var(--g);margin-top:8px}
.gl{border:3px solid var(--acc);border-radius:18px;padding:22px 24px 6px}
.gl dt{font:700 25px Inter;margin-top:14px}
.gl dd{font:400 21px/1.35 Inter;color:var(--g);margin-bottom:6px}
.box{border:3px solid var(--ink);border-radius:22px;padding:44px 36px 30px;position:relative;margin-top:30px}
.box .tag{position:absolute;top:-23px;left:36px;height:46px;padding:0 26px;border-radius:23px;color:#fff;font:700 20px 'Space Mono';letter-spacing:.1em;display:flex;align-items:center}
.box h4{font:700 31px/1.25 Inter;margin-bottom:10px}
.box p{font:400 26px/1.48 Inter}
h2.lt{font:800 50px/1.12 Inter;letter-spacing:-.01em;margin-top:18px}
.intro{font:400 28px/1.5 Inter;margin-top:12px}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:40px;margin-top:34px}
.cards.c8{gap:20px}
.card{border:2px solid var(--ln);border-radius:18px;padding:30px 20px 24px;position:relative;overflow:visible;background:#fff}
.card:before{content:"";position:absolute;left:-2px;right:-2px;top:-2px;height:12px;border-radius:18px 18px 0 0;background:var(--acc)}
.card .h{display:flex;align-items:center;gap:12px;font:800 24px Inter}
.card .num{width:44px;height:44px;border-radius:50%;background:var(--acc);color:var(--fg);font:700 21px Inter;display:flex;align-items:center;justify-content:center;flex:0 0 44px}
.card p{font:400 23px/1.4 Inter;margin-top:16px}
.cards:not(.c8) .card:not(:last-child):after{content:"›";position:absolute;right:-32px;top:50%;transform:translateY(-55%);font:800 44px Inter;color:var(--acc)}
.fact{background:#fff4cc;border-radius:18px;padding:24px}
.fact p{font:400 24px/1.45 Inter;margin-top:12px}
.talk{background:var(--cr);border-radius:22px;padding:28px 36px;margin-top:30px}
.talk ol{margin-top:14px;padding-left:0;list-style:none;counter-reset:t}
.talk li{font:400 27px/1.4 Inter;margin:8px 0;counter-increment:t;display:flex;gap:16px}
.talk li:before{content:counter(t);flex:0 0 40px;height:40px;border-radius:50%;background:var(--acc);color:var(--fg);font:700 20px Inter;display:flex;align-items:center;justify-content:center;margin-top:-2px}
.lang{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:16px}
.lang div{border:2px solid var(--acc);border-radius:46px;padding:20px 28px;font:400 23px/1.3 Inter;min-height:92px;display:flex;align-items:center}
.ban{background:var(--ink);border-radius:24px;padding:26px 30px;display:flex;align-items:center;gap:26px;color:#fff}
.ban .pill{height:50px}
.ban h2{font:800 40px Inter;flex:1}
.ban .tm{font:400 20px 'Space Mono';color:var(--ln);letter-spacing:.1em}
.tasks{flex:1;display:flex;flex-direction:column;margin-top:30px}
.task{flex:1;display:flex;flex-direction:column;margin-bottom:18px}
.task .qq{display:flex;gap:18px;font:700 28px/1.35 Inter}
.task .qq .num{flex:0 0 46px;height:46px;border-radius:50%;background:var(--acc);color:var(--fg);font:700 22px Inter;display:flex;align-items:center;justify-content:center}
.lines{flex:1;margin-left:64px;background:repeating-linear-gradient(to bottom,transparent 0,transparent 58px,var(--ln) 58px,var(--ln) 60px);min-height:62px}
.exit{border:4px solid var(--y);border-radius:24px;padding:46px 36px 20px;position:relative;margin-top:16px}
.exit .tag{position:absolute;top:-25px;left:36px;height:50px;padding:0 28px;border-radius:25px;background:var(--y);font:700 22px 'Space Mono';display:flex;align-items:center;letter-spacing:.08em}
.exit .qq{font:700 27px/1.35 Inter}
.exit .lines{margin-left:0;height:124px;flex:none;margin-bottom:14px}
.self{margin-top:34px}
.self .top{display:flex;justify-content:space-between;align-items:end}
.self .keys{display:flex}
.self .keys span{width:130px;text-align:center;font:700 18px 'Space Mono'}
.self .row{display:flex;align-items:center;justify-content:space-between;background:var(--cr);border-radius:16px;padding:0 0 0 28px;height:88px;margin-top:14px;font:400 26px Inter}
.self .row .c{display:flex}
.self .row .c i{width:130px;display:flex;justify-content:center}
.self .row .c i:before{content:"";width:44px;height:44px;border-radius:50%;border:6px solid var(--k);background:#fff}
.key{display:flex;gap:26px;align-items:flex-start;margin-top:34px;padding:30px 34px;background:var(--tint);border-radius:22px}
.key .ic{flex:0 0 64px;height:64px;border-radius:50%;background:var(--acc);color:var(--fg);font:800 34px Inter;display:flex;align-items:center;justify-content:center}
.key p{font:600 29px/1.45 Inter;margin-top:8px}
.tf{margin-top:34px}
.tf .row{display:flex;align-items:center;gap:20px;padding:16px 0;border-bottom:2px solid var(--ln);font:400 26px/1.35 Inter}
.tf .row span:first-child{flex:1}
.tf .bx{width:64px;height:48px;border:3px solid var(--ln);border-radius:10px;font:700 18px 'Space Mono';color:var(--g);display:flex;align-items:center;justify-content:center}
.ex .fig img{max-height:230px}
.cols2{columns:2;column-gap:44px}.cols2 p{break-inside:avoid-column}
.tline{display:flex;margin-top:18px;border-top:6px solid var(--acc)}
.tline div{flex:1;padding:22px 14px 0 0;position:relative}
.tline div:before{content:"";position:absolute;top:-17px;left:0;width:28px;height:28px;border-radius:50%;background:#fff;border:6px solid var(--acc)}
.tline b{display:block;font:800 26px Inter;margin-top:6px}.tline span{display:block;font:400 21px/1.35 Inter;color:var(--g);margin-top:6px}
/* opener */
.op{background:var(--acc);color:var(--fg)}
.op .wrap{position:absolute;inset:0;padding:120px 100px}
.op .un{font:700 30px 'Space Mono';letter-spacing:.2em}
.op .big{font:800 240px/0.9 Inter;letter-spacing:-.04em;margin-top:20px}
.op h1{font:800 100px/1.02 Inter;letter-spacing:-.03em;margin-top:30px;max-width:700px}
.op .ph{position:absolute;right:0;top:120px;width:560px;height:1130px;background-size:cover;background-position:center;filter:grayscale(1) contrast(1.05);mix-blend-mode:multiply;opacity:.9;border-radius:30px 0 0 30px}
.op .panel{position:absolute;left:100px;right:100px;bottom:120px;background:#fff;color:var(--ink);border-radius:30px;padding:50px 56px}
.op .panel .iq{font:800 44px/1.2 Inter;margin:10px 0 30px}
.op .grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:30px;border-top:2px solid var(--ln);padding-top:28px}
.op .grid div p{font:600 27px/1.35 Inter;margin-top:8px}
.op .soi{font:italic 400 28px/1.45 Inter;margin-top:30px;border-top:2px solid var(--ln);padding-top:26px}
.op .ls{margin-top:30px;border-top:2px solid var(--ln);padding-top:26px}
.op .ls li{list-style:none;display:flex;gap:20px;align-items:baseline;font:600 30px/1.5 Inter}
.op .ls li span{font:700 22px 'Space Mono';color:var(--g);width:150px}
.op .intro2{font:400 32px/1.45 Inter;margin-top:40px;max-width:640px}
/* misc */
.tbl{width:100%;border-collapse:collapse;margin-top:20px}
.tbl td,.tbl th{border-bottom:2px solid var(--ln);padding:16px 14px;text-align:left;vertical-align:top;font:400 24px/1.4 Inter}
.tbl th{font:700 19px 'Space Mono';letter-spacing:.1em;color:var(--g)}
.toc .u{display:flex;align-items:center;gap:24px;margin-top:34px;padding-bottom:14px;border-bottom:4px solid var(--acc)}
.toc .u b{font:800 36px Inter;flex:1}
.toc .u span{font:700 22px 'Space Mono';color:var(--g)}
.toc .l{display:flex;align-items:baseline;gap:18px;padding:7px 0;border-bottom:2px dotted var(--ln);font:400 28px Inter}
.toc .l .k{font:700 20px 'Space Mono';color:var(--g);width:110px}
.toc .l .p{margin-left:auto;font:700 26px 'Space Mono'}
.toc .l .s{font:700 16px 'Space Mono';color:#e07a5f;border:2px solid #e07a5f;border-radius:14px;padding:2px 12px}
.sec h2{font:800 64px/1.1 Inter;letter-spacing:-.02em;margin:24px 0 10px}
.sec .lead{font:400 30px/1.5 Inter;color:var(--g);max-width:1100px}
.legend{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:34px}
.legend .it{border:2px solid var(--ln);border-radius:18px;padding:24px 26px}
.legend .it .lab{display:inline-block;padding:6px 16px;border-radius:16px;color:#fff;letter-spacing:.1em}
.legend .it p{font:400 24px/1.42 Inter;margin-top:12px}
.agr{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:40px}
.agr div{background:var(--cr);border-radius:22px;padding:34px 32px;position:relative}
.agr div b{display:block;font:800 32px/1.2 Inter;margin:10px 0 10px}
.agr div p{font:400 25px/1.45 Inter}
.agr div .n{font:700 22px 'Space Mono';color:var(--g)}
.glo{columns:3;column-gap:44px;margin-top:24px}
.glo div{break-inside:avoid;padding:5px 0 6px;border-bottom:2px solid var(--ln)}
.glo b{font:700 22px Inter}.glo span{display:block;font:400 18px/1.3 Inter;color:var(--g)}
.glo .lt{font:800 28px Inter;color:var(--y);border:none;padding-top:8px}
.glo i{font:400 17px 'Space Mono';color:var(--g);font-style:normal}
.rub{width:100%;border-collapse:separate;border-spacing:0;margin-top:18px}
.rub th{background:var(--ink);color:#fff;font:700 18px 'Space Mono';letter-spacing:.08em;padding:14px;text-align:left}
.rub td{border-bottom:2px solid var(--ln);padding:14px;font:400 21px/1.38 Inter;vertical-align:top}
.rub td:first-child{font:700 24px 'Space Mono';width:90px;text-align:center}
.wtk{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:18px}
.wtk div{border:2px solid var(--ln);border-radius:40px;padding:16px 22px;font:600 24px Inter;display:flex;align-items:center;gap:14px}
.wtk div:before{content:"";width:28px;height:28px;border:3px solid var(--acc);border-radius:7px;flex:0 0 28px}
"""

def e(s):
    return s  # conteúdo já contém HTML intencional (<b>, <i>)

def header(left, right):
    return f'<div class="hd"><span>{left}</span><span>{right}</span></div>'

def footer(n):
    return f'<div class="ft"><span>THE INVESTIGATOR</span><span class="n">{n}</span></div>'

def page(inner, n=None, hd=None, cls="", style=""):
    h = header(*hd) if hd else ""
    f = footer(n) if n is not None else ""
    return f'<section class="page {cls}" style="{style}">{h}{inner}{f}</section>'

def uvars(u):
    U = UNITS[u]
    return f"--acc:{U['acc']};--fg:{U['fg']};--tint:{U['tint']}"

def readflow(arr):
    out = []
    for k, v in arr:
        out.append(f"<h3>{v}</h3>" if k == "h" else f"<p>{v}</p>")
    return '<div class="rd">' + "".join(out) + "</div>"

def fig(f):
    src, cap, cr = f
    if not os.path.exists(os.path.join(H, "img", src)):
        return f'<div class="fig"><div style="height:420px;background:#eee;display:flex;align-items:center;justify-content:center;font:700 30px Inter;color:#999">{src}</div><div class="cap">{cap}</div><div class="cr">{cr}</div></div>'
    return f'<div class="fig"><img src="img/{src}"><div class="cap">{cap}</div><div class="cr">{cr}</div></div>'

def mock(kind, acc):
    if kind == "email":
        return f'''<div class="fig" style="padding:18px"><div style="background:#fff;border-radius:12px;border:2px solid #d9d4c5;overflow:hidden;font:400 20px Inter">
<div style="background:#404040;color:#fff;padding:12px 18px;font:600 19px Inter;display:flex;justify-content:space-between"><span>New message</span><span>_ ⤢ ✕</span></div>
<div style="padding:12px 18px;border-bottom:1px solid #e5e5e5"><span style="color:#6b6658">To</span>&nbsp; prof.heitor@school.com</div>
<div style="padding:12px 18px;border-bottom:1px solid #e5e5e5;font-weight:600">Question about Lesson 4</div>
<div style="padding:16px 18px;line-height:1.5">Dear Professor Heitor,<br><br>I am writing to ask a question about email signatures. Could you please explain it again?<br><br>Best regards,<br>Ana Souza · Grade 7A</div>
<div style="padding:12px 18px 16px;display:flex;gap:14px;align-items:center"><span style="background:#0b57d0;color:#fff;border-radius:20px;padding:8px 24px;font-weight:600">Send</span><span style="font-size:24px">📎</span></div></div>
<div class="cap">The parts of an email: address, subject, greeting, message, closing and signature.</div></div>'''
    if kind == "bubble":
        dots = ""
        import math
        for i in range(10):
            a = i * math.pi * 2 / 10
            x = 194 + 160 * math.cos(a); y = 200 + 160 * math.sin(a)
            dots += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="16" fill="#d9d4c5"/>'
        inner = ""
        for i, (dx, dy) in enumerate([(-50, -40), (40, -50), (55, 30), (-45, 45), (0, 70)]):
            inner += f'<circle cx="{194+dx}" cy="{200+dy}" r="15" fill="{acc}"/>'
        return f'''<div class="fig"><svg viewBox="0 0 388 400" style="width:100%;display:block;background:#fff;border-radius:8px">
{dots}<circle cx="194" cy="200" r="110" fill="{acc}" fill-opacity=".12" stroke="{acc}" stroke-width="4" stroke-dasharray="10 8"/>{inner}
<circle cx="194" cy="200" r="26" fill="#16161a"/><text x="194" y="208" text-anchor="middle" font-family="Inter" font-weight="800" font-size="22" fill="#fff">YOU</text></svg>
<div class="cap">Inside a filter bubble, you see only similar ideas (coloured). Other ideas stay outside (grey).</div></div>'''
    if kind == "slips":
        sl = [("lamb", "\"Mary had a little lamb, its fleece was white as snow.\"", "S. J. Hale, 1830"), ("telegraph", "\"The telegraph is a wonder of our age.\"", "The Times, 1851"), ("bicycle", "\"She rode her bicycle to the village.\"", "Punch, 1869")]
        cards = "".join(f'<div style="background:#fffdf5;border:2px solid #c9bc9a;border-radius:6px;padding:14px 16px;margin:{0 if k==0 else -10}px 0 0 {k*26}px;box-shadow:0 4px 10px rgba(0,0,0,.12);transform:rotate({(-2,1.5,-1)[k]}deg);font-family:Georgia,serif;position:relative"><div style="font:700 24px Georgia">{w}</div><div style="font:italic 400 18px/1.35 Georgia;margin-top:6px">{q}</div><div style="font:400 15px Georgia;color:#6b6658;margin-top:6px;text-align:right">{s}</div></div>' for k, (w, q, s) in enumerate(sl))
        return f'<div class="fig" style="padding:24px 18px">{cards}<div class="cap" style="margin-top:22px">Word slips like these came by post from volunteers: a word, an example and the book where they found it. (Our drawing.)</div></div>'
    if kind == "paper":
        return f'''<div class="fig" style="padding:18px"><div style="background:#f4ecd8;border:2px solid #b9ad92;padding:18px 16px;font-family:Georgia,serif;color:#1d1a14;text-align:center">
<div style="font:700 15px Georgia;letter-spacing:.08em;border-bottom:2px solid #1d1a14;padding-bottom:6px">NEW YORK · THURSDAY, FEBRUARY 17, 1898 · ONE CENT</div>
<div style="font:900 40px/1 Georgia;margin:10px 0 6px">THE JOURNAL</div>
<div style="font:900 31px/1.05 Georgia;text-transform:uppercase;border-top:3px double #1d1a14;padding-top:10px">Destruction of the warship Maine was the work of an enemy</div>
<svg viewBox="0 0 340 130" style="width:100%;margin:12px 0;display:block"><rect width="340" height="130" fill="#e9dfc6"/><path d="M0 105 Q85 95 170 105 T340 105 V130 H0Z" fill="#b9ad92"/><path d="M60 100 L280 100 L262 80 L80 80Z" fill="#1d1a14"/><rect x="130" y="55" width="22" height="25" fill="#1d1a14"/><rect x="185" y="60" width="16" height="20" fill="#1d1a14"/><path d="M205 70 l12 -38 l8 26 l20 -30 l-4 32 l30 -14 l-22 26 l28 4 l-34 10z" fill="#e07a5f" stroke="#1d1a14" stroke-width="2"/></svg>
<div style="font:400 15px/1.4 Georgia;text-align:left">Assistant Secretary Roosevelt convinced the explosion was not an accident. The Journal offers $50,000 reward for the conviction of the criminals...</div></div>
<div class="cap">Our drawing of a famous front page from 1898. The newspaper blamed Spain with no evidence. Later studies said the cause was probably an accident inside the ship.</div></div>'''
    if kind == "report":
        rows = [("CLAIM", "\"A new law bans phones in all Brazilian schools from tomorrow.\""), ("SOURCE", "A forwarded message. No author, no date."), ("ACROSS", "gov.br and two news websites: the law exists, but it started in 2025 and has exceptions."), ("LABEL", "<b style=\"color:#e07a5f\">EXAGGERATED</b>")]
        r = "".join(f'<div style="display:flex;gap:12px;padding:10px 0;border-bottom:2px solid #e3ded2"><span style="flex:none;width:96px;font:700 15px Space Mono;letter-spacing:.06em;color:#6b6658;padding-top:3px">{a}</span><span style="font:400 19px/1.35 Inter">{b}</span></div>' for a, b in rows)
        return f'<div class="fig" style="padding:22px 20px"><div style="background:#fff;border-radius:12px;border:2px solid #d9d4c5;padding:16px 20px"><div style="font:800 22px Inter;margin-bottom:6px">Fact-check report · Pair 4</div>{r}</div><div class="cap">An example of a fact-check report, with the four steps.</div></div>'
    if kind == "chat":
        msgs = [("l", "Did you see my message??", "21:02"), ("l", "Hello???", "21:40"), ("r", "Sorry, I was having dinner with my family 🙂", "22:15"), ("r", "Can we talk tomorrow at school?", "22:15")]
        b = "".join(f'<div style="display:flex;justify-content:{"flex-end" if s=="r" else "flex-start"};margin-top:10px"><div style="max-width:78%;background:{"#d9fdd3" if s=="r" else "#fff"};border-radius:12px;padding:10px 14px;font:400 19px/1.35 Inter;box-shadow:0 1px 2px rgba(0,0,0,.12)">{t}<div style="text-align:right;font:400 13px Inter;color:#667781;margin-top:2px">{h}{" <span style=\"color:#53bdeb\">✓✓</span>" if s=="r" else ""}</div></div></div>' for s, t, h in msgs)
        return f'<div class="fig" style="padding:18px"><div style="background:#efe7de;border-radius:12px;overflow:hidden"><div style="background:#075e54;color:#fff;padding:12px 16px;font:600 20px Inter">Lucas · <span style="font-weight:400;font-size:16px">online</span></div><div style="padding:6px 14px 16px">{b}</div></div><div class="cap">Everyone has a different rhythm in chats. (Our drawing.)</div></div>'
    if kind == "sketch":
        return f'''<div class="fig" style="padding:18px"><svg viewBox="0 0 388 470" style="width:100%;display:block;background:#fffdf5;border-radius:8px">
<g fill="none" stroke="#16161a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
<rect x="104" y="20" width="180" height="340" rx="22"/><path d="M124 70 h140 M124 150 h140 M124 230 h140"/>
<rect x="124" y="80" width="140" height="60" rx="6"/><rect x="124" y="160" width="140" height="60" rx="6"/></g>
<rect x="124" y="245" width="140" height="70" rx="10" fill="{acc}" fill-opacity=".2" stroke="{acc}" stroke-width="3"/>
<text x="194" y="273" text-anchor="middle" font-family="Inter" font-weight="700" font-size="15" fill="#16161a">You're all caught up.</text>
<text x="194" y="296" text-anchor="middle" font-family="Inter" font-size="14" fill="#16161a">Take a break?</text>
<path d="M284 280 q50 0 60 -60" fill="none" stroke="{acc}" stroke-width="3"/><text x="300" y="205" font-family="Inter" font-weight="700" font-size="15" fill="{acc}">ADDED</text>
<path d="M60 110 l30 30 M90 110 l-30 30" stroke="#16161a" stroke-width="3"/><text x="20" y="170" font-family="Inter" font-size="14" fill="#16161a">autoplay</text><text x="20" y="188" font-family="Inter" font-size="14" fill="#16161a">REMOVED</text>
<text x="194" y="410" text-anchor="middle" font-family="Inter" font-size="16" fill="#555">"We added a break message because</text>
<text x="194" y="432" text-anchor="middle" font-family="Inter" font-size="16" fill="#555">the feed had no end."</text></svg>
<div class="cap">An example of a paper sketch for a kinder app.</div></div>'''
    return ""

FIT = {"twostep","dataposter","refresh","minard","bayard","hollerith","corbato","scroll","highlight","creator","likes","kodak","punch","lock","social","nightingale2","badchart","survey","foley","fairies","radiofamily","camobscura","photo1","photo2","cards","darwintree","philtrans","alvimcorrea","phonautograph","sherlock","encyclopedie","ipod","arpanet","nightrose","network","perceptron","kitchener","unclesam","monalisa","handaxe","sputnik","jacquard","enigma","kjohnson","nightport","bug","moonhoax","cipherdisk","caesar","salon"}

def npages(i):
    return 5 if (i + 1) in (HOWTO | INSIDE) else 4

def credit(k):
    return CRED.get(k, "Wikimedia Commons")

def discover(i, d, pn, st, hdL, tag):
    F = FEAT[i]
    def src(k):
        for ext in ("jpg", "svg"):
            if os.path.exists(os.path.join(H, "img", f"{k}.{ext}")): return f"img/{k}.{ext}"
        return None
    ims = "".join(f'<div class="fig" style="flex:1"><img src="{src(k)}" style="height:500px;max-height:500px;object-fit:{"contain" if k in FIT else "cover"}"><div class="cap">{c}</div><div class="cr">{credit(k)}</div></div>' for k, c in F["imgs"] if src(k))
    tl = '<div class="tline">' + "".join(f'<div><b>{y}</b><span>{t}</span></div>' for y, t in F["tl"]) + "</div>"
    body = f'''<div class="body"><div class="kick">DISCOVER · {F["k"]}</div><h2 class="lt" style="font-size:58px">{F["t"]}</h2><div class="q" style="margin-top:8px">{F["dek"]}</div>
<div style="display:flex;gap:28px;margin-top:34px">{ims}</div>
<div class="rd cols2" style="margin-top:34px">{"".join(f"<p>{x}</p>" for x in F["p"])}</div>
<div class="box" style="margin-top:auto;border-color:var(--acc)"><div class="tag" style="background:var(--acc);color:var(--fg)">DISCUSSION</div><p style="font-weight:600">{FQ[i]}</p></div>
<div style="margin-top:40px"><div class="lab">Timeline</div>{tl}</div></div>'''
    return page(body, pn, (hdL, tag + " · DISCOVER"), style=st)

def lesson_pages(i, d, pn):
    u = d["u"]; U = UNITS[u]; n = i + 1; st = uvars(u)
    hdL = "DIGITAL LITERACY · GRADE 7"; tag = f"UNIT {u} · LESSON {n}"
    sumpill = f'<span class="pill" style="border:3px solid #e07a5f;color:#e07a5f;height:52px">SUMMATIVE {d["sum"]}</span>' if d.get("sum") else ""
    hyp = d["hyp"]
    side = (fig(d["img"]) if d.get("img") else mock(d.get("mock"), U["acc"]))
    side += '<dl class="gl"><div class="lab">Glossary</div>' + "".join(f"<dt>{w}</dt><dd>{x}</dd>" for w, x in d["gloss"]) + "</dl>"
    A = f'''<div class="body">
<div class="meta"><span class="pill" style="background:var(--acc);color:var(--fg)">LESSON {n}</span><span>40 MIN</span>{sumpill}</div>
<h1 class="t">{d["title"]}</h1><div class="q">{d["q"]}</div>
<div class="start" style="background:var(--tint)"><div class="lab">Warm-up</div><p>{d["launch"]}</p></div>
<div class="cols" style="margin-top:40px"><div class="main"><div class="kick">READ</div><div style="height:22px"></div>{readflow(d["read"] + d["read2"])}</div><div class="side">{side}</div></div>
<div class="box" style="margin-top:auto"><div class="tag" style="background:var(--ink)">EXTRA</div><h4>{hyp[0]}</h4><p>{hyp[1]}</p></div>
</div>'''
    out = [page(A, pn, (hdL, tag + " · READ"), style=st), discover(i, d, pn + 1, st, hdL, tag)]
    q = pn + 2
    if n in HOWTO or n in INSIDE:
        inner = howto(n) if n in HOWTO else inside(n, U["acc"])
        out.append(page(f'<div class="body{" ins" if n in INSIDE else ""}">{inner}</div>', q, (hdL, tag + (" · HOW TO" if n in HOWTO else " · HOW IT WORKS")), style=st)); q += 1
    c8 = len(d["cards"]) > 4
    cards = "".join(f'<div class="card"><div class="h"><span class="num">{k+1}</span>{h}</div><p>{t}</p></div>' for k, (h, t) in enumerate(d["cards"]))
    side2 = (fig(d["fig"]) if d.get("fig") else "") + f'<div class="fact"><div class="lab">Fact</div><p>{d["fact"]}</p></div>'
    bl, bc, bt = d["bx"] if d.get("bx") else (None, None, None)
    B = f'''<div class="body">
<div class="kick">RECAP</div><h2 class="lt">{d["lt"]}</h2><div class="intro">{d["intro"]}</div>
<div class="cards {'c8' if c8 else ''}">{cards}</div>
<div class="cols ex" style="margin-top:36px"><div class="main"><div class="key" style="margin-top:0"><div class="ic">!</div><div><div class="lab">Summary</div><p>{EXTRA[i][0]}</p></div></div>
<div class="tf"><div class="lab">True or false</div>{"".join(f'<div class="row"><span>{k+1}. {x}</span><span class="bx">T</span><span class="bx">F</span></div>' for k,x in enumerate(EXTRA[i][1]))}</div></div><div class="side">{side2}</div></div>
<div class="talk"><div class="lab">Discussion · pairs</div><ol>{"".join(f"<li>{x}</li>" for x in d["talk"])}</ol></div>
<div style="margin-top:30px" class="lab">Classroom language</div>
<div class="lang">{"".join(f"<div>“{x}”</div>" for x in d["lang"])}</div>
{f'<div class="box" style="border-color:{bc};margin-top:auto"><div class="tag" style="background:{bc}">{bl}</div><p>{bt}</p></div>' if bl else ''}
</div>'''
    out.append(page(B, q, (hdL, tag + " · RECAP"), style=st)); q += 1
    tasks = "".join(f'<div class="task"><div class="qq"><span class="num">{k+1}</span><span>{x}</span></div><div class="lines"></div></div>' for k, x in enumerate(d["tr"]))
    exits = "".join(f'<div class="qq">{k+1}. {x}</div><div class="lines"></div>' for k, x in enumerate(d["ex"]))
    keys = [("#5aa469", "ALONE"), ("#f5b700", "WITH HELP"), ("#e07a5f", "NOT YET")]
    rows = "".join(f'<div class="row"><span>I can {c}</span><span class="c">' + "".join(f'<i style="--k:{k}"></i>' for k, _ in keys) + "</span></div>" for c in d["can"])
    C = f'''<div class="body">
<div class="ban"><span class="pill" style="background:var(--acc);color:var(--fg)">TRY IT</span><h2>{d["tt"]}</h2><span class="tm">{d["tm"]}</span></div>
<div class="tasks">{tasks}</div>
<div class="exit"><div class="tag">EXIT TICKET</div>{exits}</div>
<div class="self"><div class="top"><span class="lab" style="color:var(--ink)">Self-check · I can...</span><span class="keys">{"".join(f'<span style="color:{k}">{t}</span>' for k, t in keys)}</span></div>{rows}</div>
</div>'''
    out.append(page(C, q, (hdL, tag + " · PRACTICE"), style=st))
    return out

def opener(u, pn, lessons):
    U = UNITS[u]
    ls = "".join(f'<li><span>LESSON {n}</span>{t}</li>' for n, t in lessons)
    inner = f'''<div class="ph" style="background-image:url(img/{U["img"]})"></div><div class="wrap">
<div class="un">UNIT</div><div class="big">0{u}</div><h1>{U["name"]}</h1>
<div class="intro2">{U["intro"]}</div></div>
<div class="panel"><div class="lab">Inquiry question</div><div class="iq">{U["q"]}</div>
<div class="grid"><div><div class="lab">Key concept</div><p>{U["concept"]}</p></div><div><div class="lab">Related concepts</div><p>{U["related"]}</p></div><div><div class="lab">Global context</div><p>{U["gc"]}</p></div></div>
<div class="soi"><span class="lab" style="font-style:normal">Statement of inquiry</span><br>{U["soi"]}</div>
<ul class="ls">{ls}</ul></div>'''
    return page(inner, None, None, "op", uvars(u))

def review(u, pn):
    R = REVIEWS[u]; U = UNITS[u]
    words = "".join(f"<div>{w}</div>" for w in R["words"])
    quiz = "".join(f'<div class="task" style="flex:none;height:150px"><div class="qq"><span class="num">{k+1}</span><span>{q}</span></div><div class="lines"></div></div>' for k, q in enumerate(R["quiz"]))
    inner = f'''<div class="body">
<div class="kick">UNIT {u} REVIEW</div><h2 class="lt">Look back: {U["name"]}</h2>
<div class="intro">Tick the words you can explain. Circle the ones you need to study again.</div>
<div class="lab" style="margin-top:30px">Words to know</div><div class="wtk">{words}</div>
<div class="lab" style="margin-top:40px">Quick check</div><div class="tasks" style="flex:none;margin-top:20px">{quiz}</div>
<div class="box" style="margin-top:auto;border-color:var(--acc)"><div class="tag" style="background:var(--acc);color:var(--fg)">REFLECT</div><p>{R["look"]}</p><div class="lines" style="margin:10px 0 0;height:182px;flex:none"></div></div>
</div>'''
    return page(inner, pn, ("DIGITAL LITERACY · GRADE 7", f"UNIT {u} · REVIEW"), style=uvars(u))

CYCLE = '<div class="lab" style="margin-top:50px">The design cycle</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:24px;margin-top:18px">' + "".join(f'<div style="background:{c};color:{f};border-radius:22px;padding:30px 26px"><div style="font:800 70px Inter">{l}</div><div style="font:800 30px Inter;margin-top:6px">{t}</div><div style="font:400 23px/1.4 Inter;margin-top:10px">{x}</div></div>' for l,t,x,c,f in [("A","Inquire","Understand the problem and research it.","#f5b700","#16161a"),("B","Develop","Imagine different ideas and make a plan.","#4c9f9a","#fff"),("C","Create","Follow your plan and make your product.","#e07a5f","#fff"),("D","Evaluate","Test, get feedback and improve.","#16161a","#fff")]) + '</div>'

def build():
    pages = []
    # numeração: capa (Canva) = página 0; título = 1
    pn = 1
    lesson_pn = {}
    # pré-cálculo de páginas para o sumário
    p = 8  # 1 título, 2 sumário, 3 how to use, 4 agreements, 5 chrome, 6 classroom language, 7 semester map
    unit_start = {}
    for u in (1, 2, 3):
        unit_start[u] = p; p += 1
        for i, d in enumerate(L):
            if d["u"] == u:
                lesson_pn[i] = p; p += npages(i)
        p += 3  # review + news spread
    rub_p, glo_p = p, p + 1

    # 1 TITLE
    pages.append(page(f'''<div style="position:absolute;inset:0;padding:160px 110px;display:flex;flex-direction:column">
<div class="mono" style="font:700 26px 'Space Mono';letter-spacing:.2em;color:var(--g)">BRIGHTBEE SCHOOL · IB MYP</div>
<div style="font:800 150px/0.95 Inter;letter-spacing:-.04em;margin-top:60px">Digital<br>Literacy</div>
<div style="display:flex;align-items:center;gap:30px;margin-top:50px"><span class="pill" style="background:var(--y);font-size:30px;height:66px;border-radius:33px">GRADE 7</span><span style="font:700 40px Inter">The Investigator · 2027</span></div>
<div style="font:400 34px/1.5 Inter;color:var(--g);margin-top:50px;max-width:900px">Semester 1 · Finding Information · Data and Safety · Tech and Me</div>
<div style="margin-top:auto;border-top:3px solid var(--ink);padding-top:50px">
<div class="lab">This book belongs to</div><div style="border-bottom:2px solid var(--ln);height:90px"></div>
<div style="display:flex;gap:40px;margin-top:40px"><div style="flex:1"><div class="lab">Class</div><div style="border-bottom:2px solid var(--ln);height:80px"></div></div><div style="flex:1"><div class="lab">Teacher</div><div style="font:600 30px Inter;padding-top:30px;border-bottom:2px solid var(--ln);height:80px">Prof. Heitor Henrique</div></div></div>
<div class="mono" style="font:400 20px 'Space Mono';color:var(--g);margin-top:60px">Internal teaching material · Brightbee School · Teresina-PI · Not for sale</div></div></div>''', None, None, "", "--acc:#f5b700"))

    # 2 CONTENTS
    toc = ""
    for u in (1, 2, 3):
        U = UNITS[u]
        toc += f'<div class="u" style="--acc:{U["acc"]}"><span class="pill" style="background:{U["acc"]};color:{U["fg"]};height:46px">UNIT {u}</span><b>{U["name"]}</b><span>{unit_start[u]}</span></div>'
        for i, d in enumerate(L):
            if d["u"] == u:
                s = f'<span class="s">SUMMATIVE {d["sum"]}</span>' if d.get("sum") else ""
                toc += f'<div class="l"><span class="k">L{i+1:02d}</span><span>{d["title"]}</span>{s}<span class="p">{lesson_pn[i]}</span></div>'
        toc += f'<div class="l"><span class="k">REV</span><span>Unit {u} Review</span><span class="p">{(lambda k: lesson_pn[k]+npages(k))(max(k for k,d in enumerate(L) if d["u"]==u))}</span></div><div class="l"><span class="k">NEWS</span><span>Investigator News</span><span class="p">{(lambda k: lesson_pn[k]+npages(k)+1)(max(k for k,d in enumerate(L) if d["u"]==u))}</span></div>'
    toc += f'<div class="u" style="--acc:#16161a"><b>Toolkit</b><span></span></div><div class="l"><span class="k">A</span><span>MYP Rubrics</span><span class="p">{rub_p}</span></div><div class="l"><span class="k">B</span><span>Glossary</span><span class="p">{glo_p}</span></div><div class="l"><span class="k">C</span><span>My Notes</span><span class="p">{glo_p+1}</span></div>'
    pages.append(page(f'<div class="body toc"><div class="kick" style="--acc:var(--y)">CONTENTS</div><h2 class="lt">Semester 1</h2>{toc}<div class="l" style="margin-top:20px;border:none"><span class="k">START</span><span>How to use this book · Our agreements · Grade 6 quiz · Classroom language · Semester map</span><span class="p">3</span></div></div>', 2, ("DIGITAL LITERACY · GRADE 7", "CONTENTS"), style="--acc:#f5b700"))

    # 3 HOW TO USE
    legend = [("READ", "#16161a", "The first page of each lesson: a text with pictures, a glossary and an extra text."),
              ("DISCOVER", "#3b82c4", "A page of history, science or society that connects the lesson to the real world."),
              ("RECAP", "#f5b700", "The key ideas in steps, a true or false check and questions to discuss with a partner."),
              ("PRACTICE", "#e07a5f", "A short activity in class, an exit ticket and a self-check."),
              ("HOW TO", "#4285f4", "Step-by-step instructions for Google Drive, Google Search and your Google account."),
              ("HOW IT WORKS", "#16161a", "How a technology works, with examples and an exercise."),
              ("INVESTIGATOR NEWS", "#1d3557", "A real news story at the end of each unit."),
              ("SUMMATIVE", "#e07a5f", "An assessed task. It always happens in class, never at home.")]
    lg = "".join(f'<div class="it"><span class="lab" style="background:{c}">{t}</span><p>{x}</p></div>' for t, c, x in legend)
    pages.append(page(f'''<div class="body sec"><div class="kick" style="--acc:var(--y)">START HERE</div><h2>How to use this book</h2>
<div class="lead">Every lesson takes 40 minutes and has four pages: you <b>read</b>, you <b>discover</b>, you <b>recap</b> and you <b>practise</b>. Some lessons have an extra page. There is no homework: everything happens in class.</div>
<div class="legend">{lg}</div>
<div class="box" style="margin-top:auto;border-color:var(--y)"><div class="tag" style="background:var(--y);color:var(--ink)">SELF-CHECK</div><p>At the end of each lesson, colour one circle for each sentence: <b style="color:#5aa469">green</b> = I can do it alone, <b style="color:#c99600">yellow</b> = I can do it with help, <b style="color:#e07a5f">red</b> = not yet. Your teacher uses it to help you.</p></div></div>''', 3, ("DIGITAL LITERACY · GRADE 7", "START HERE"), style="--acc:#f5b700"))

    # 4 AGREEMENTS
    ag = [("Respect people", "We criticise ideas and respect people, in class and online."),
          ("Respect the equipment", "No food or drinks near the computers. We report any problem to the teacher."),
          ("My account is mine", "I never share my password. I log out at the end of every class."),
          ("Check before I share", "I ask who made it, when, why, and where the evidence is. Then I decide."),
          ("My own work", "We don't use generative AI to do our work. We research, write and create ourselves, and we always give credit."),
          ("Speak up", "If I see bullying or something strange online, I tell the teacher.")]
    agh = "".join(f'<div><span class="n">0{k+1}</span><b>{t}</b><p>{x}</p></div>' for k, (t, x) in enumerate(ag))
    pages.append(page(f'''<div class="body sec"><div class="kick" style="--acc:var(--y)">START HERE</div><h2>Our agreements</h2>
<div class="lead">These are the rules of our class. We read them together on the first day and we sign them.</div><div class="agr">{agh}</div>
<div style="margin-top:auto;display:flex;gap:40px"><div style="flex:1"><div class="lab">Student signature</div><div style="border-bottom:2px solid var(--ln);height:90px"></div></div><div style="flex:1"><div class="lab">Date</div><div style="border-bottom:2px solid var(--ln);height:90px"></div></div></div></div>''', 4, ("DIGITAL LITERACY · GRADE 7", "START HERE"), style="--acc:#f5b700"))

    # 5 GRADE 6 QUIZ
    qz = [("ALGORITHMS", "Why do two friends see different videos in their feeds?"),
          ("COOKIES", "What does a website save when you click <i>Accept cookies</i>?"),
          ("PHISHING", "A message says you won a prize and asks for your password. What do you do?"),
          ("PASSWORDS", "Write two rules for a strong password."),
          ("FAKE NEWS", "Name one Brazilian fact-checking agency."),
          ("FAKE NEWS", "In the MIT study (2018), which news spread faster on Twitter: true or false?"),
          ("COPYRIGHT", "What does a <b>CC BY</b> licence ask you to do?"),
          ("CYBERBULLYING", "You see a classmate being mocked in a group chat. Write two things you can do."),
          ("E-WASTE", "Where should an old phone or battery go?"),
          ("AI", "How does a computer learn to recognise a cat in a photo?")]
    qzh = "".join(f'''<div style="background:#faf6ea;border-radius:20px;padding:20px 24px;display:flex;flex-direction:column"><div style="display:flex;gap:14px;align-items:center"><span style="flex:none;width:40px;height:40px;border-radius:50%;background:#3b82c4;color:#fff;font:800 21px Inter;display:flex;align-items:center;justify-content:center">{k+1}</span><span style="font:700 16px 'Space Mono';letter-spacing:.12em;color:#6b6658">{t}</span></div><div style="font:500 23px/1.35 Inter;margin-top:10px">{q}</div><div style="border-bottom:2px solid var(--ln);margin-top:auto;height:50px"></div><div style="border-bottom:2px solid var(--ln);height:50px"></div></div>''' for k, (t, q) in enumerate(qz))
    pages.append(page(f'''<div class="body sec"><div class="kick" style="--acc:#3b82c4">START HERE</div><h2>Grade 6 quiz</h2>
<div class="lead">Ten questions about the lessons of Grade 6. Answer with a partner in Lesson 1. Then your teacher corrects the answers with the class.</div>
<div style="display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:20px;margin-top:30px;flex:1">{qzh}</div>
<div style="display:flex;justify-content:flex-end;align-items:center;gap:16px;margin-top:24px;font:700 22px 'Space Mono';letter-spacing:.1em">CORRECT ANSWERS <span style="border:3px solid #3b82c4;border-radius:14px;padding:8px 26px;font:800 28px Inter">___ / 10</span></div></div>''', 5, ("DIGITAL LITERACY · GRADE 7", "START HERE"), style="--acc:#3b82c4"))

    # 6 CLASSROOM LANGUAGE
    cl = [("Researching", ["According to ___, ___.", "I found this information on ___.", "How do you know that?", "Is this source reliable?"]),
          ("Working in a team", ["Can you share the file with me?", "I left a comment on your part.", "Let's check the version history.", "Whose turn is it to ___?"]),
          ("Discussing", ["I see your point, but ___.", "I agree / I disagree because ___.", "Can you give me an example?", "So you think that ___?"]),
          ("Giving feedback", ["One thing that worked well is ___.", "I wish you had ___.", "I have a question about ___.", "Next time, you could ___."])]
    clh = "".join(f'<div style="background:var(--cr);border-radius:22px;padding:30px 32px"><div class="lab">{t}</div>' + "".join(f'<div style="font:400 27px/1.35 Inter;padding:14px 0;border-bottom:2px solid var(--ln)">“{x}”</div>' for x in xs) + "</div>" for t, xs in cl)
    pages.append(page(f'''<div class="body sec"><div class="kick" style="--acc:var(--y)">START HERE</div><h2>Classroom language</h2>
<div class="lead">In our class, we speak English. Use these phrases every day. Mistakes are part of learning a language.</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:36px">{clh}</div></div>''', 6, ("DIGITAL LITERACY · GRADE 7", "START HERE"), style="--acc:#f5b700"))

    # 7 SEMESTER MAP
    sm = ""
    for u in (1, 2, 3):
        U = UNITS[u]
        items = "".join(f'<div style="display:flex;gap:18px;align-items:center;padding:12px 0;border-bottom:2px solid var(--ln);font:400 25px Inter"><span style="width:44px;height:44px;border-radius:50%;background:{U["acc"]};color:{U["fg"]};font:700 19px Inter;display:flex;align-items:center;justify-content:center;flex:0 0 44px">{i+1}</span>{d["title"]}{"<span class=lab style=margin-left:auto;color:#e07a5f>SUMMATIVE</span>" if d.get("sum") else ""}</div>' for i, d in enumerate(L) if d["u"] == u)
        sm += f'<div style="margin-top:34px"><div style="display:flex;align-items:center;gap:20px"><span class="pill" style="background:{U["acc"]};color:{U["fg"]};height:46px">UNIT {u}</span><b style="font:800 34px Inter">{U["name"]}</b></div>{items}</div>'
    pages.append(page(f'''<div class="body sec"><div class="kick" style="--acc:var(--y)">START HERE</div><h2>Semester map</h2>
<div class="lead">15 lessons, one per week. Three units and three summative tasks, all in class.</div>{sm}</div>''', 7, ("DIGITAL LITERACY · GRADE 7", "START HERE"), style="--acc:#f5b700"))

    # UNITS
    for u in (1, 2, 3):
        idx = [i for i, d in enumerate(L) if d["u"] == u]
        pages.append(opener(u, unit_start[u], [(i + 1, L[i]["title"]) for i in idx]))
        for i in idx:
            pages += lesson_pages(i, L[i], lesson_pn[i])
        rp = lesson_pn[idx[-1]] + npages(idx[-1])
        pages.append(review(u, rp))
        pages += [page(h, None) for h in news_spread(u, UNITS[u]['acc'], rp + 1)]

    # RUBRICS
    rub = [("A", "Inquiring and analysing", "I ask good questions and explain a problem.", "I explain the problem and why it matters.", "I explain the problem, find information and use it to decide.", "I explain the problem in detail and use many sources to decide."),
           ("B", "Developing ideas", "I have one idea.", "I have ideas and draw a simple plan.", "I have different ideas, choose one and explain why.", "I compare ideas, choose the best one with reasons and make a clear plan."),
           ("C", "Creating the solution", "I start my product with a lot of help.", "I make my product with some help.", "I follow my plan and make a good product.", "I follow my plan, make a great product and explain changes."),
           ("D", "Evaluating", "I say if my product is good or bad.", "I say what works and what doesn't.", "I test my product, explain what works and how to improve it.", "I test my product, use feedback and explain how it helps people.")]
    rr = "".join(f'<tr><td>{c}</td><td style="font-weight:700">{n}</td><td>{a}</td><td>{b}</td><td>{cc}</td><td>{dd}</td></tr>' for c, n, a, b, cc, dd in rub)
    pages.append(page(f'''<div class="body sec"><div class="kick" style="--acc:var(--y)">TOOLKIT A</div><h2>MYP Design rubrics</h2>
<div class="lead">Our summative tasks use the MYP Design criteria. Read what each level means in simple words.</div>
<table class="rub"><tr><th></th><th>CRITERION</th><th>1-2</th><th>3-4</th><th>5-6</th><th>7-8</th></tr>{rr}</table>
<div class="lab" style="margin-top:44px">Our summatives</div>
<table class="tbl"><tr><th>TASK</th><th>LESSON</th><th>CRITERION</th></tr><tr><td><b>Fact-check report</b> · claim, source, other sources, label</td><td>6</td><td>A · Inquiring and analysing</td></tr><tr><td><b>Data poster</b> · three tips for Grade 6 in Google Slides</td><td>10</td><td>B · Developing ideas · C · Creating</td></tr><tr><td><b>A kinder app</b> · sketch, test and improve one screen</td><td>15</td><td>C · Creating · D · Evaluating</td></tr></table>
{CYCLE}</div>''', rub_p, ("DIGITAL LITERACY · GRADE 7", "TOOLKIT"), style="--acc:#f5b700"))

    # GLOSSARY
    g = {}
    for i, d in enumerate(L):
        for w, x in d["gloss"]:
            g.setdefault(w.lower(), (w, x, i + 1))
    items = sorted(g.values(), key=lambda t: t[0].lower())
    gl = ""; last = ""
    for w, x, n in items:
        ch0 = w[0].upper()
        if ch0 != last:
            gl += f'<div class="lt">{ch0}</div>'; last = ch0
        gl += f'<div><b>{w}</b> <i>L{n}</i><span>{x}</span></div>'
    pages.append(page(f'<div class="body sec"><div class="kick" style="--acc:var(--y)">TOOLKIT B</div><h2>Glossary</h2><div class="lead">All the new words of the semester. The number shows the lesson.</div><div class="glo">{gl}</div></div>', glo_p, ("DIGITAL LITERACY · GRADE 7", "TOOLKIT"), style="--acc:#f5b700"))

    # NOTES
    pages.append(page('<div class="body sec"><div class="kick" style="--acc:var(--y)">TOOLKIT C</div><h2>My notes</h2><div class="lines" style="margin:30px 0 0;flex:1"></div></div>', glo_p + 1, ("DIGITAL LITERACY · GRADE 7", "TOOLKIT"), style="--acc:#f5b700"))

    # BACK COVER (light, explorer trail)
    _st = [(1, 300, 990, "Team work in Google Drive, better searches, choosing sources and lateral reading."),
           (2, 1110, 1290, "Personal data, privacy settings, safe accounts and a poster for Grade 6."),
           (3, 300, 1590, "Design tricks, thinking traps, creators and fans, friendships and a kinder app.")]
    _trail = '<svg width="1410" height="2250" viewBox="0 0 1410 2250" style="position:absolute;inset:0"><path d="M300 990 C300 1180 1110 1100 1110 1290 C1110 1480 300 1400 300 1590 C300 1780 1110 1700 1110 1890" fill="none" stroke="#cfc4a6" stroke-width="9" stroke-dasharray="2 24" stroke-linecap="round"/></svg>'
    _stations = ""
    for u, x, y, txt in _st:
        U = UNITS[u]
        _stations += f'<div style="position:absolute;left:{x-115}px;top:{y-115}px;width:230px;height:230px;border-radius:50%;border:12px solid {U["acc"]};background:#fff url(img/{U["img"]}) center/cover;box-shadow:0 10px 30px rgba(0,0,0,.15)"></div>'
        _stations += f'<div style="position:absolute;left:{x-135}px;top:{y-135}px;width:66px;height:66px;border-radius:50%;background:{U["acc"]};color:{U["fg"]};font:800 32px Inter;display:flex;align-items:center;justify-content:center;border:5px solid #fbf7ec">{u}</div>'
        side = f"left:{x+160}px;text-align:left" if x < 700 else f"right:{1410-x+160}px;text-align:right"
        _stations += f'<div style="position:absolute;{side};top:{y-80}px;width:640px"><div style="font:700 22px \'Space Mono\';letter-spacing:.16em;color:{U["dark"]}">UNIT {u}</div><div style="font:800 50px/1.1 Inter;letter-spacing:-.02em;margin:6px 0 12px">{U["name"]}</div><div style="font:400 27px/1.45 Inter;color:#4a463c">{txt}</div></div>'
    import math as _m
    _N, _R, _cx, _cy = 46, 100, 150, 150
    _P = []
    for i in range(_N):
        yy = 1 - 2 * (i + .5) / _N; r = (1 - yy * yy) ** .5; th = i * 2.39996
        x, z = r * _m.cos(th), r * _m.sin(th)
        X, Y, Z = x, yy * _m.cos(.3) - z * _m.sin(.3), yy * _m.sin(.3) + z * _m.cos(.3)
        _P.append((X, Y, Z))
    _lines, _nodes = [], []
    for i, p in enumerate(_P):
        for j in range(i + 1, _N):
            q = _P[j]
            if sum((p[k] - q[k]) ** 2 for k in range(3)) < .42 and p[2] > -.2 and q[2] > -.2:
                hot = (i * 7 + j * 3) % 9 == 0 and p[2] > .2 and q[2] > .2
                op = .25 + .75 * max(0, (p[2] + q[2]) / 2)
                _lines.append(f'<line x1="{_cx+p[0]*_R:.1f}" y1="{_cy-p[1]*_R:.1f}" x2="{_cx+q[0]*_R:.1f}" y2="{_cy-q[1]*_R:.1f}" stroke="{"#f5b700" if hot else "#16161a"}" stroke-width="{3 if hot else 2}" opacity="{1 if hot else op:.2f}"/>')
        if p[2] > -.2:
            _nodes.append(f'<circle cx="{_cx+p[0]*_R:.1f}" cy="{_cy-p[1]*_R:.1f}" r="{2.5+5*max(p[2],0):.1f}" fill="#16161a" opacity="{.3+.7*max(p[2],0):.2f}"/>')
    _ship = f'<ellipse cx="{_cx}" cy="{_cy}" rx="165" ry="48" fill="none" stroke="#e07a5f" stroke-width="5" stroke-dasharray="14 10" transform="rotate(-18 {_cx} {_cy})"/><g transform="translate({_cx+150} {_cy-60}) rotate(-30)"><path d="M0 -26 L14 14 L0 6 L-14 14 Z" fill="#16161a"/><circle cx="0" cy="-4" r="4" fill="#f5b700"/><path d="M-6 14 L0 30 L6 14 Z" fill="#e07a5f"/></g>'
    _glass = f'<circle cx="{_cx}" cy="{_cy}" r="118" fill="#fbf7ec"/>' + "".join(_lines) + "".join(_nodes) + f'<circle cx="{_cx}" cy="{_cy}" r="118" fill="none" stroke="#16161a" stroke-width="6"/>' + _ship
    _stars = "".join(f'<path d="M{x} {y-9} L{x+2.5} {y-2.5} L{x+9} {y} L{x+2.5} {y+2.5} L{x} {y+9} L{x-2.5} {y+2.5} L{x-9} {y} L{x-2.5} {y-2.5}z" fill="{c}"/>' for x, y, c in [(330, 40, "#3b82c4"), (345, 170, "#16161a"), (20, 320, "#f5b700"), (25, 20, "#16161a")])
    _flag = f'<svg style="position:absolute;left:925px;top:1700px" width="370" height="370" viewBox="0 0 370 370">{_stars}{_glass}</svg>'
    _flag += '<div style="position:absolute;right:520px;top:1790px;width:640px;text-align:right"><div style="font:700 22px \'Space Mono\';letter-spacing:.2em;color:#a4472f">END OF SEMESTER 1</div><div style="font:800 64px/1.05 Inter;letter-spacing:-.025em;margin-top:8px">Next: <span style="color:#3b82c4">Semester 2</span></div><div style="font:400 28px/1.45 Inter;color:#4a463c;margin-top:12px">In Semester 2, the lessons<br>become more practical.</div></div>'
    pages.append(page(f'''<div style="position:absolute;inset:0;background:#fbf7ec;color:#16161a">
<div style="position:absolute;left:0;right:0;top:0;height:22px;display:flex"><span style="flex:1;background:#3b82c4"></span><span style="flex:1;background:#f5b700"></span><span style="flex:1;background:#e07a5f"></span></div>
<div style="position:absolute;left:110px;right:110px;top:140px">
<div style="font:700 26px 'Space Mono';letter-spacing:.2em;color:#8a6700">THE INVESTIGATOR · DIGITAL LITERACY · GRADE 7</div>
<div style="font:800 88px/1.02 Inter;letter-spacing:-.035em;margin-top:34px">Grade 7<br><span style="background:linear-gradient(transparent 62%,#f5b700 62%)">Semester 1</span></div>
<div style="font:400 32px/1.5 Inter;color:#4a463c;margin-top:36px;max-width:1080px">Three units and fifteen lessons about information, data and the way technology changes our lives.</div></div>
<div style="position:absolute;left:110px;top:700px;font:700 24px 'Space Mono';letter-spacing:.2em;color:#6b6658;display:flex;align-items:center;gap:18px"><span style="width:50px;height:8px;border-radius:4px;background:#16161a"></span>THIS SEMESTER</div>
{_trail}{_stations}{_flag}
<div style="position:absolute;left:110px;right:110px;bottom:110px;border-top:2px solid #d9d4c5;padding-top:34px;display:flex;justify-content:space-between;font:400 22px 'Space Mono';color:#6b6658"><span>BRIGHTBEE SCHOOL · TERESINA-PI</span><span>IB MYP · BNCC · 2027</span></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:22px;display:flex"><span style="flex:1;background:#3b82c4"></span><span style="flex:1;background:#f5b700"></span><span style="flex:1;background:#e07a5f"></span></div>
</div>''', None))

    # REFERENCES (after back cover)
    import re as _re
    used = sorted(set(_re.findall(r'(?:src="|url\()img/([a-z0-9_]+)\.', "".join(pages))))
    blocks = []
    for h, items in ref_sections(used):
        blocks.append(f'<h3 style="font:800 30px Inter;margin:26px 0 10px;break-after:avoid;color:#16161a">{h}</h3>')
        blocks += [f'<p style="font:400 19px/1.45 Inter;margin:0 0 12px;break-inside:avoid;overflow-wrap:anywhere;text-align:left">{x}</p>' for x in items]
    # split into pages by rough character budget
    chunks, cur, n = [], [], 0
    for b in blocks:
        ln = len(_re.sub("<[^>]+>", "", b)) + 160
        if n + ln > 9800 and cur: chunks.append(cur); cur, n = [], 0
        cur.append(b); n += ln
    chunks.append(cur)
    p0 = len(pages) + 1
    for j, c in enumerate(chunks):
        title = '<div class="kick" style="--acc:var(--y)">REFERÊNCIAS</div><h2>Referências</h2><div class="lead">Fontes usadas neste livro, conforme a ABNT NBR 6023:2018.</div>' if j == 0 else ''
        pages.append(page(f'<div class="body sec">{title}<div style="columns:2;column-gap:56px;margin-top:20px">{"".join(c)}</div></div>', p0 + j, ("DIGITAL LITERACY · GRADE 7", "REFERÊNCIAS"), style="--acc:#f5b700"))

    doc = f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Digital Literacy G7 2027 · The Investigator</title><style>{CSS}{XCSS}</style></head><body>{"".join(pages)}</body></html>'
    open(OUT, "w").write(doc)
    print(len(pages), "pages ->", OUT)

build()
