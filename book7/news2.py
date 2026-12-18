import json, os
D = os.path.dirname(__file__)
G = "#1d3557"

def _cred():
    try: return json.load(open(os.path.join(D, "img", "credits.json")))
    except Exception: return {}

def _src(k):
    for ext in ("jpg", "png", "svg"):
        if os.path.exists(os.path.join(D, "img", f"{k}.{ext}")): return f"img/{k}.{ext}"
    return None

def fig(spec, h, cap):
    kind, v = spec
    if kind == "img" and _src(v):
        inner = f'<img src="{_src(v)}" style="width:100%;height:100%;object-fit:cover"><span style="position:absolute;right:12px;bottom:10px;background:rgba(0,0,0,.55);color:#fff;font:400 15px Inter;padding:4px 9px;border-radius:6px">{_cred().get(v, "Wikimedia Commons")}</span>'
    elif kind == "pair":
        a, la, b, lb = v
        cell = lambda k, l, col: f'<div style="flex:1;position:relative"><img src="{_src(k)}" style="width:100%;height:100%;object-fit:cover;object-position:top"><span style="position:absolute;left:16px;top:16px;background:{col};color:#fff;font:700 20px Space Mono;letter-spacing:.1em;padding:8px 14px;border-radius:10px">{l}</span><span style="position:absolute;right:10px;bottom:8px;background:rgba(0,0,0,.55);color:#fff;font:400 14px Inter;padding:3px 8px;border-radius:6px">{_cred().get(k, "Wikimedia Commons")}</span></div>'
        inner = f'<div style="display:flex;gap:10px;height:100%">{cell(a, la, "#1f5c45")}{cell(b, lb, "#e07a5f")}</div>'
    else:
        inner = v if kind == "html" else '<div style="height:100%;background:#cbdcef"></div>'
    return f'<figure style="margin:0"><div style="position:relative;height:{h}px;border-radius:24px;overflow:hidden;background:#fff">{inner}</div><figcaption style="font:400 21px/1.4 Inter;color:#3c5570;margin-top:12px">{cap}</figcaption></figure>'


SPONSORED = """<div style="height:100%;background:#e8f0fa;display:flex;align-items:center;justify-content:center">
<div style="width:460px;background:#fff;border-radius:22px;box-shadow:0 10px 30px rgba(0,0,0,.12);overflow:hidden;font-family:Inter">
<div style="padding:16px 22px;border-bottom:1px solid #eee;font:800 24px Georgia">The Daily Atlantic</div>
<div style="height:170px;background:linear-gradient(135deg,#1d3557,#3b82c4);display:flex;align-items:center;justify-content:center;font-size:84px">💳</div>
<div style="padding:16px 22px"><div style="display:inline-block;background:#fff3c4;color:#7a5b00;font:700 15px Inter;padding:4px 10px;border-radius:6px;letter-spacing:.06em">SPONSORED CONTENT</div>
<div style="font:800 25px/1.25 Inter;margin-top:10px">Did millennials kill the bank? Why young people need a new way to pay</div>
<div style="font:400 17px Inter;color:#777;margin-top:8px">Presented by a bank company</div></div>
<div style="background:#fff7d6;padding:14px 22px;font:600 18px/1.4 Inter;color:#6b5600">More than 80% of the middle school students thought this was a real news story.</div></div></div>"""

SHIRT = """<div style="height:100%;background:#fde8ef;display:flex;align-items:center;justify-content:center;gap:40px">
<svg viewBox="0 0 300 300" style="width:300px;height:300px"><path d="M95 40 L40 70 L15 130 L60 150 L75 120 L75 270 L225 270 L225 120 L240 150 L285 130 L260 70 L205 40 C195 70 105 70 95 40Z" fill="#f48fb1" stroke="#c2185b" stroke-width="6" stroke-linejoin="round"/><text x="150" y="190" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="#fff">STOP</text><text x="150" y="226" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="#fff">BULLYING</text></svg>
<div style="width:330px;font:400 26px/1.45 Inter;color:#4a2233"><b style="font:700 20px Space Mono;letter-spacing:.12em;color:#c2185b">LAST WEDNESDAY OF FEBRUARY</b><br>Today, Pink Shirt Day happens every year in Canada and in schools in many other countries.</div></div>"""

WIKI = """<div style="height:100%;background:#eef4fb;display:flex;align-items:center;justify-content:center">
<div style="width:900px;background:#fff;border-radius:18px;box-shadow:0 10px 30px rgba(0,0,0,.12);overflow:hidden;font-family:Georgia,serif">
<div style="display:flex;gap:26px;padding:14px 26px;border-bottom:1px solid #a2a9b1;font:400 20px Inter;color:#0645ad"><b style="color:#202122">Article</b><span>Talk</span><span style="margin-left:auto;color:#202122">Read</span><span>Edit</span><span style="background:#fff3c4;padding:0 8px;border-radius:6px">View history</span></div>
<div style="padding:26px 34px"><div style="font:400 44px Georgia;border-bottom:1px solid #a2a9b1;padding-bottom:8px">Parnaíba River</div>
<div style="font:400 15px Inter;color:#54595d;margin-top:8px">From Wikipedia, the free encyclopedia</div>
<p style="font:400 23px/1.6 Georgia;margin-top:16px;color:#202122">The <b>Parnaíba River</b> is a river in northeastern Brazil. It forms the border between the states of Piauí and Maranhão and flows into the Atlantic Ocean through a large delta.<sup style="color:#0645ad">[1]</sup> The river is important for the water supply of Teresina.<sup style="color:#0645ad;background:#fff3c4">[<i>citation needed</i>]</sup></p>
<div style="font:700 22px Georgia;margin-top:14px;border-bottom:1px solid #a2a9b1">References</div>
<div style="font:400 18px Inter;color:#202122;margin-top:8px">1. ^ <span style="color:#0645ad">Agência Nacional de Águas. Bacia do Parnaíba.</span></div></div></div></div>"""

PRIVATE = """<div style="height:100%;background:#fff4cc;display:flex;align-items:center;justify-content:center">
<div style="width:520px;background:#fff;border-radius:22px;box-shadow:0 10px 30px rgba(0,0,0,.12);padding:26px 30px;font-family:Inter">
<div style="font:800 28px Inter">Privacy</div>
<div style="display:flex;align-items:center;justify-content:space-between;margin-top:22px;padding:16px 0;border-bottom:1px solid #eee"><div><div style="font:600 24px Inter">Private account</div><div style="font:400 18px Inter;color:#777;margin-top:4px">Only people you approve can see your videos</div></div><span style="width:70px;height:38px;border-radius:19px;background:#ccc;position:relative;display:block"><span style="position:absolute;left:4px;top:4px;width:30px;height:30px;border-radius:50%;background:#fff"></span></span></div>
<div style="display:flex;justify-content:space-between;padding:16px 0;font:400 22px Inter"><span>Who can comment</span><b>Everyone</b></div>
<div style="background:#fff7d6;border-radius:12px;padding:14px 18px;font:600 19px/1.4 Inter;color:#6b5600;margin-top:10px">In 2020, this setting was OFF by default for teenagers.</div></div></div>"""

LOOTBOX = """<div style="height:100%;background:#fbe9e3;display:flex;align-items:center;justify-content:center">
<div style="width:460px;background:#2c3e64;border-radius:22px;box-shadow:0 10px 30px rgba(0,0,0,.2);padding:28px;font-family:Inter;color:#fff;text-align:center;position:relative">
<div style="font:800 26px Inter">MYSTERY BOX</div><div style="font-size:120px;margin:10px 0">🎁</div>
<div style="font:400 20px Inter;opacity:.85">What's inside? Open to find out!</div>
<div style="display:inline-block;margin-top:16px;background:#f5b700;color:#16161a;border-radius:14px;padding:10px 26px;font:800 22px Inter">BUY · R$ 9,90</div>
<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div style="width:380px;height:380px;border-radius:50%;border:18px solid #e07a5f;position:relative"><div style="position:absolute;left:50%;top:-10px;width:18px;height:400px;background:#e07a5f;transform:translateX(-50%) rotate(45deg)"></div></div></div></div></div>"""

NEWS2 = {
 1: dict(quote="Use Wikipedia to start your research, then read the sources in the References.",
  tag="15 JANUARY 2026 · THE INTERNET", head="Wikipedia turns 25",
  dek="It started as a small experiment. Today, it is one of the most visited websites in the world, and almost everything in it was written by volunteers.",
  img1=(("html", WIKI), "An example of a Wikipedia article. Every fact needs a source, and every change is saved in the history."),
  img2=(("img", "wikiglobe"), "The Wikipedia logo: a puzzle globe with letters from many writing systems."),
  p=["On 15 January 2001, Jimmy Wales and Larry Sanger started a new website. They already had an online encyclopedia written by experts, called Nupedia, but it was very slow: in its first year, it published only about 20 articles. So they tried something different: a <b>wiki</b>, a website that anyone can edit.",
     "The word <i>wiki</i> comes from Hawaiian and means <i>quick</i>. In a few months, volunteers wrote thousands of articles. In May 2001, the Portuguese Wikipedia started. Today, there are versions in more than 300 languages.",
     "How can a website that anyone can edit be reliable? Wikipedia has rules. Articles must have a <b>neutral point of view</b>: they present different perspectives, not the opinion of the author. And every fact must be <b>verifiable</b>: it needs a source. When a fact has no source, editors add a small warning: <i>citation needed</i>.",
     "Every change is saved in the page <b>history</b>, like the version history in Google Docs. When someone writes something false on purpose, other volunteers and special programs, called <b>bots</b>, can undo it in seconds. Some popular articles are protected, and only experienced editors can change them.",
     "In 2005, the science journal <i>Nature</i> asked experts to compare science articles from Wikipedia and from the famous <i>Encyclopaedia Britannica</i>. The experts found mistakes in both. Wikipedia had a few more, but the difference was smaller than many people expected.",
     "Wikipedia is not perfect. Some topics have more articles than others, and most editors are men from rich countries. That is why the Wikimedia community runs projects to write about women, Africa, Latin America and Indigenous peoples. Anyone, including students, can help.",
     "For school research, Wikipedia is a good <b>starting point</b>. Read the article to understand the topic, then go to the <b>References</b> at the bottom. Open the original sources, check them on other websites and cite them."],
  facts=[("2001", "Wikipedia starts"), ("300+", "languages"), ("60 million+", "articles"), ("Seconds", "to undo vandalism")],
  think=["Why did Wikipedia grow faster than Nupedia?", "What does \"citation needed\" mean, and why is it important?", "Is there a topic about Piauí or Teresina that is missing on Wikipedia? What would you write?"],
  src="Wikimedia Foundation; Nature, v. 438, p. 900-901 (2005); Wikipedia: History of Wikipedia."),
 2: dict(quote="In 2023, a European regulator decided that TikTok did not protect the data of teenagers well enough.",
  tag="SEPTEMBER 2023 · DUBLIN, IRELAND", head="TikTok fined for teenagers' privacy",
  dek="A European regulator fined TikTok 345 million euros. The problem was in the settings of the accounts of teenagers.",
  img1=(("img", "publicacct"), "In a public account, anyone on the app can see the videos and the comments."),
  img2=(("html", PRIVATE), "Our drawing of the setting at the centre of the case."),
  p=["In September 2023, the Data Protection Commission of Ireland, a European regulator, fined TikTok <b>345 million euros</b>. TikTok's European office is in Dublin, so this regulator checks the company for all of Europe.",
     "The regulator studied the app in the second half of 2020. It found that the accounts of users aged 13 to 17 were <b>public by default</b>. This means that anyone on the app could see their videos and comment on them, unless the teenager changed the setting.",
     "The regulator also found <b>design tricks</b>. When teenagers created an account or posted a video, the app showed the public option in a way that pushed them to choose it.",
     "Another problem was a tool called <i>Family Pairing</i>. It connected the account of a teenager with the account of an adult, but the app did not check if the adult was really a parent.",
     "TikTok said it did not agree with the decision. It also said it had already changed the settings: since January 2021, the accounts of users aged 13 to 15 are private by default.",
     "In Europe, data protection laws say that companies must protect children's data with special care. In Brazil, the LGPD says the same: the data of children and teenagers must be used in their <b>best interest</b>.",
     "Default settings matter, because most people never change them. Check the settings of the apps you use: is your account public or private? Who can comment, send messages and see your videos?"],
  facts=[("345 million", "euros"), ("13 to 17", "years old"), ("Public", "by default in 2020"), ("2021", "private by default for 13-15")],
  think=["Why do default settings matter so much?", "What design trick did the regulator find?", "Is your account public or private? Who can send you messages?"],
  src="Data Protection Commission (Ireland), decision of 15 September 2023; Brasil, Lei 13.709/2018 (LGPD), art. 14."),
 3: dict(quote="In 2025, Brazil approved the ECA Digital, a law to protect children and teenagers in apps and games.",
  tag="SEPTEMBER 2025 · BRASÍLIA, BRAZIL", head="A new law for children online",
  dek="The ECA Digital changes the rules for apps, social networks and games used by children and teenagers in Brazil.",
  img1=(("img", "congresso"), "The National Congress, in Brasília, voted the law in August 2025."),
  img2=(("html", LOOTBOX), "Our drawing: loot boxes in games are not allowed for children and teenagers."),
  p=["On 17 September 2025, the president of Brazil signed the <b>Lei 15.211</b>. People call it the <b>ECA Digital</b>, because it adds rules about the internet to the ECA, the Statute of the Child and the Adolescent, from 1990.",
     "In August 2025, a video by a Brazilian creator about the exposure of children on social media was watched by millions of people. Many families and schools discussed it. A few weeks later, Congress voted the law.",
     "The law says that apps and games used by children and teenagers must have the <b>highest level of privacy</b> in their default settings. They must also offer tools for parents to follow and limit the use.",
     "On social networks, the accounts of users under 16 must be linked to the account of a parent or guardian. Apps must also check the age of users with better methods, not only by asking <i>Are you over 18?</i>",
     "The law forbids <b>loot boxes</b> in games for children and teenagers. A loot box is a surprise box that you buy with money, without knowing what is inside. It works like the reward loop you studied in Lesson 11.",
     "Companies also can't use the data of children and teenagers to make profiles for targeted ads. Companies that don't follow the law can receive fines.",
     "The law starts to apply in 2026. Many people say that it is an important step. Others say that it will be difficult to check every app. Laws help, and our own choices and conversations at home help too."],
  facts=[("15.211", "the number of the law"), ("Under 16", "accounts linked to a parent"), ("0", "loot boxes for minors"), ("2026", "the law starts to apply")],
  think=["Which rule of the ECA Digital do you think is the most important? Why?", "Why are loot boxes a problem for children?", "Which design trick from this unit would you add to the law?"],
  src="Brasil, Lei 15.211/2025 (ECA Digital); Brasil, Lei 8.069/1990 (ECA); Agência Senado (2025)."),
}

def _p(t): return f'<p style="font:400 29px/1.55 Inter;color:#1a2230;margin:0 0 22px;break-inside:avoid-column">{t}</p>'

def news_spread(u, acc, pn):
    N = NEWS2[u]
    head = f'''<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:4px solid {G};padding-bottom:14px"><div style="font:800 46px/1 Inter;letter-spacing:-.02em;color:{G}">Investigator News <span style="font:700 20px Space Mono;letter-spacing:.15em;vertical-align:middle;margin-left:14px">SPECIAL REPORT</span></div><span style="background:{acc};color:#fff;border-radius:20px;padding:8px 20px;font:700 20px Space Mono;letter-spacing:.1em">UNIT {u}</span></div>'''
    foot = lambda n, side: f'<div style="position:absolute;left:82px;right:82px;bottom:50px;display:flex;justify-content:space-between;font:400 21px Space Mono;color:#3c5570"><span>THE INVESTIGATOR</span><span>{n}</span></div>'
    wrap = lambda inner, n: f'<div style="position:absolute;inset:0;background:#e3edf8;padding:76px 82px 120px;display:flex;flex-direction:column">{inner}</div>{foot(n, 0)}'
    a = f'''{head}
<div style="font:700 22px Space Mono;letter-spacing:.14em;color:{acc};margin-top:40px">{N["tag"]}</div>
<div style="font:800 100px/1.02 Inter;letter-spacing:-.035em;color:{G};margin-top:14px">{N["head"]}</div>
<div style="font:500 36px/1.4 Inter;color:#2c4560;margin-top:24px;max-width:1160px">{N["dek"]}</div>
<div style="margin-top:36px">{fig(N["img1"][0], 720, N["img1"][1])}</div>
<div style="columns:2;column-gap:56px;margin-top:34px">{"".join(_p(t) for t in N["p"][:3])}</div>'''
    facts = "".join(f'<div style="flex:1;text-align:center"><div style="font:800 40px/1.1 Inter;color:#fff">{x}</div><div style="font:600 21px Inter;color:#bcd4ef;margin-top:4px">{y}</div></div>' for x, y in N["facts"])
    think = "".join(f'<li style="margin-top:16px">{q}<div style="border-bottom:2px solid #cbdcef;height:26px"></div></li>' for q in N["think"])
    b = f'''{head}
<div style="display:flex;gap:46px;margin-top:40px"><div style="flex:1.15;columns:1">{"".join(_p(t) for t in N["p"][3:5])}</div><div style="flex:1">{fig(N["img2"][0], 600, N["img2"][1])}</div></div>
<div style="columns:2;column-gap:56px;margin-top:10px">{"".join(_p(t) for t in N["p"][5:])}</div>
<div style="font:800 44px/1.25 Inter;letter-spacing:-.01em;color:{G};border-left:10px solid {acc};padding:6px 0 6px 34px;margin:14px 0 34px">{N["quote"]}</div>
<div style="display:flex;align-items:center;background:{G};border-radius:26px;padding:26px 24px"><div style="font:700 19px Space Mono;letter-spacing:.12em;color:#bcd4ef;width:150px;padding-left:10px">KEY<br>FACTS</div>{facts}</div>
<div style="display:flex;gap:30px;margin-top:30px;flex:1"><div style="flex:1.4;background:#fff;border-radius:26px;padding:28px 32px;border-left:10px solid {acc}"><div style="font:700 20px Space Mono;letter-spacing:.12em;color:{acc}">THINK AND TALK</div><ol style="font:400 29px/1.45 Inter;margin:6px 0 0;padding-left:34px">{think}</ol></div>
<div style="flex:1;background:#eef4fb;border-radius:26px;padding:28px 30px"><div style="font:700 20px Space Mono;letter-spacing:.12em;color:{G}">SOURCES</div><div style="font:400 22px/1.5 Inter;color:#2c4560;margin-top:10px">{N["src"]}</div><div style="font:400 18px/1.4 Inter;color:#6b7686;margin-top:14px">Text written for this book, based on these sources.</div></div></div>'''
    return wrap(a, pn), wrap(b, pn + 1)
