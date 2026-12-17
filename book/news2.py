import json, os
D = os.path.dirname(__file__)
G = "#1f5c45"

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
        inner = v if kind == "html" else '<div style="height:100%;background:#cfe3d6"></div>'
    return f'<figure style="margin:0"><div style="position:relative;height:{h}px;border-radius:24px;overflow:hidden;background:#fff">{inner}</div><figcaption style="font:400 21px/1.4 Inter;color:#3c5a4c;margin-top:12px">{cap}</figcaption></figure>'

# ---- drawn figures (no photo needed) ----
PROTEIN = '''<svg viewBox="0 0 640 600" style="width:100%;height:100%;background:#f3faf5"><defs><marker id="a" markerWidth="10" markerHeight="10" refX="5" refY="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f5c45"/></marker></defs>
<text x="40" y="60" font-family="Space Mono" font-weight="700" font-size="20" fill="#1f5c45" letter-spacing="3">FROM A CHAIN TO A SHAPE</text>
''' + "".join(f'<circle cx="{58+i*44}" cy="130" r="17" fill="{c}"/>' for i, c in enumerate(["#e07a5f", "#4c9f9a", "#f5b700", "#6c63c7"] * 3 + ["#e07a5f"])) + '''
<text x="40" y="190" font-family="Inter" font-size="25" fill="#22302a">1. A protein is a chain of small parts.</text>
<path d="M320 215 v55" stroke="#1f5c45" stroke-width="6" marker-end="url(#a)"/>
<path transform="translate(0,-20)" d="M150 430 C 170 300, 300 300, 300 390 S 440 500, 460 380 S 560 310, 560 420 S 470 540, 330 500 S 180 540, 210 450" fill="none" stroke="#4c9f9a" stroke-width="30" stroke-linecap="round"/>
<path transform="translate(0,-20)" d="M150 430 C 170 310, 290 310, 295 380" fill="none" stroke="#e07a5f" stroke-width="30" stroke-linecap="round"/>
<text x="40" y="550" font-family="Inter" font-size="25" fill="#22302a">2. It folds into a 3D shape.</text><text x="40" y="584" font-family="Inter" font-weight="700" font-size="25" fill="#1f5c45">The shape decides its job!</text></svg>'''

AIPOST = '''<div style="height:100%;background:#f3faf5;display:flex;align-items:center;justify-content:center">
<div style="width:420px;background:#fff;border-radius:28px;box-shadow:0 10px 30px rgba(0,0,0,.12);overflow:hidden;font-family:Inter">
<div style="display:flex;gap:12px;align-items:center;padding:18px 20px"><span style="width:46px;height:46px;border-radius:50%;background:#cfe3d6"></span><div><b style="font:700 20px Inter">daily.pics</b><div style="font:400 15px Inter;color:#888">2 h</div></div><span style="margin-left:auto;background:#eef0ff;color:#4b4fc7;border-radius:10px;padding:5px 10px;font:700 15px Inter">✨ AI info</span></div>
<div style="height:250px;background:linear-gradient(135deg,#c9d6ff,#e2e2e2);display:flex;align-items:center;justify-content:center;font-size:110px">🧥</div>
<div style="padding:16px 20px;font:400 18px/1.4 Inter;color:#333"><b>❤ 2.1M</b> · 🔁 540K<br>"Look at this amazing jacket!!"</div>
<div style="background:#fff7d6;padding:14px 20px;font:600 18px/1.4 Inter;color:#6b5600">⚠ Stop: Who posted it first? Where else is this news?</div></div></div>'''

PHONE = '''<div style="height:100%;background:#f3faf5;display:flex;align-items:center;justify-content:center;gap:60px">
<div style="width:330px;height:560px;border:14px solid #16161a;border-radius:46px;background:#fff;padding:34px 24px;box-sizing:border-box;font-family:Inter">
<div style="font:800 28px Inter">Settings</div><div style="font:400 18px Inter;color:#777;margin-top:4px">Account · age 12</div>
''' + "".join(f'<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #eee;padding:16px 0;font:600 20px Inter">{t}<span style="width:56px;height:32px;border-radius:16px;background:{"#4c9f9a" if on else "#ccc"};position:relative"><span style="position:absolute;top:4px;{"right" if on else "left"}:4px;width:24px;height:24px;border-radius:50%;background:#fff"></span></span></div>' for t, on in [("Private account", 1), ("Messages from strangers", 0), ("Show my location", 0), ("Personalised ads", 0), ("Parent tools", 1)]) + '''
</div><div style="width:380px;font:400 26px/1.45 Inter;color:#22302a"><b style="font:700 20px Space Mono;letter-spacing:.12em;color:#e07a5f">SAFE BY DEFAULT</b><br>Under the ECA Digital, the account of a person under 18 must <b>start</b> with the safest settings. You do not need to find them.</div></div>'''

NEWS2 = {
 1: dict(quote="Computers only do what programs tell them. People write the programs.",
  tag="20 JULY 1969 · THE MOON", head="The code that landed on the Moon",
  dek="Three minutes before the first Moon landing, an alarm appeared on the computer. The astronauts were safe because of software written by people on Earth.",
  img1=(("img", "aldrin"), "Buzz Aldrin on the Moon, photographed by Neil Armstrong during Apollo 11 (NASA)."),
  img2=(("img", "hamilton"), "Margaret Hamilton in 1969, next to the printed code of the Apollo software (MIT / NASA)."),
  p=["On 20 July 1969, the astronauts Neil Armstrong and Buzz Aldrin were flying down to the Moon in a small spacecraft called the <b>Eagle</b>. Millions of people were watching on TV. Then, only minutes before landing, a light came on and a number appeared on the computer screen: <b>1202</b>.",
     "The astronauts did not know what it meant. In Houston, the control team had only seconds to decide: stop the landing or continue? A young engineer had a list of all the alarm codes. He said it was safe to go on. The Eagle landed, and Armstrong said: \"The Eagle has landed.\"",
     "Why was it safe? Because of the <b>software</b>. The computer had too many jobs at the same time. But its program knew which jobs were the most important. It stopped the small jobs and kept the big ones: steering the engine and showing the height and the speed.",
     "The team that wrote this software was led by <b>Margaret Hamilton</b>, a programmer at MIT, a university in the USA. In the 1960s, very few people knew the word software. Hamilton used the name <b>software engineering</b> to show that writing programs is serious work, like building a bridge.",
     "The Apollo computer was tiny for today. It had about 72 KB of memory for its programs and about 4 KB for its work. A simple photo on your phone is bigger than that! The programs were stored in <b>rope memory</b>: workers wove copper wires by hand through small rings. A wire through a ring meant 1. A wire around it meant 0.",
     "A famous photo shows Hamilton next to a pile of paper as tall as she is. It is the printed code of the Apollo software. In 2016, she received the Presidential Medal of Freedom, the highest prize for a citizen in the USA. She died in October 2026, at the age of 90.",
     "Today you use computers to write, send emails and save files in the cloud. Every app you open is software, and people wrote it. Computers only do what programs tell them. Good programmers, like Hamilton, also think about what can go wrong, and they plan for it."],
  facts=[("1969", "Apollo 11 lands"), ("72 KB", "program memory"), ("1 and 0", "wires and rings"), ("2016", "Medal of Freedom")],
  think=["Why is it important that a program knows which jobs come first?", "Hamilton's code was printed on paper. Where is the code of the apps you use?", "Think of an app you use. What could go wrong, and how could the programmers plan for it?"],
  src="NASA; Smithsonian National Air and Space Museum; MIT News (Nov 2016); The Boston Globe (Oct 2026)."),
 2: dict(quote="AI finds patterns in data. People decide how to use it.",
  tag="9 OCTOBER 2024 · STOCKHOLM", head="The AI that solved a 50-year puzzle",
  dek="Scientists tried for half a century to predict the shape of proteins. An AI called AlphaFold did it, and its creators won the Nobel Prize in Chemistry.",
  img1=(("img", "myoglobin"), "The 3D shape of myoglobin, a protein that keeps oxygen in your muscles."),
  img2=(("html", PROTEIN), "Every protein starts as a chain. The way it folds decides what it does."),
  p=["Your body is full of tiny machines called <b>proteins</b>. They help you move, see, digest food and fight germs. Each protein is a long chain of small parts that folds into a 3D shape, a bit like origami. The shape decides the job of the protein.",
     "For about 50 years, scientists tried to predict the shape of a protein from its chain. In the laboratory, finding one shape could take years of work. There are millions of proteins, so this was a huge problem.",
     "In 2020, a team at Google DeepMind, led by <b>Demis Hassabis</b> and <b>John Jumper</b>, presented an AI model called <b>AlphaFold2</b>. They tested it in an international competition where scientists compare their predictions. The results were so accurate that many scientists were surprised.",
     "How does it work? AlphaFold learned from the protein shapes that scientists had already found in the lab. This was its <b>training data</b>. Like the neuron you studied in Lesson 9, but with millions of connections, it found patterns between chains and shapes. Then it could predict shapes that nobody had seen before.",
     "With AlphaFold, the team predicted the structure of almost all the <b>200 million proteins</b> that researchers know. They put the results in a free online database. According to the Nobel committee, more than two million people from 190 countries have used AlphaFold2.",
     "On 9 October 2024, Hassabis and Jumper won half of the <b>Nobel Prize in Chemistry</b>. The other half went to <b>David Baker</b>, a scientist who uses computers to design completely new proteins. Scientists now use these tools to better understand antibiotic resistance and to study enzymes that can break down plastic.",
     "Remember: AlphaFold does not understand proteins like a person. It finds patterns in data. Scientists still test its predictions in the lab. AI is a powerful tool, and people decide how to use it."],
  facts=[("50 years", "an open problem"), ("2020", "AlphaFold2"), ("200 million", "proteins predicted"), ("190", "countries use it")],
  think=["What was the training data of AlphaFold?", "Why do scientists still test the predictions of an AI?", "Think of a problem in your city. How could AI help people solve it?"],
  src="The Nobel Prize, press release (9 Oct 2024); Google DeepMind."),
 3: dict(quote="Stop, check, then share. A real photo can wait one minute.",
  tag="MARCH 2023 · THE INTERNET", head="The photo that never happened",
  dek="A picture of the Pope in a big white jacket went viral. Millions believed it. It was made by AI, and it changed how social media deal with fake images.",
  img1=(("pair", ("popereal", "REAL PHOTO", "popefake", "FAKE · MADE WITH AI")), "Left: a real photo of Pope Francis in Korea, 2014. Right: the fake image made with AI in March 2023."),
  img2=(("html", AIPOST), "Since 2024, some apps add a label when a post was made with AI."),
  p=["On 24 March 2023, a photo appeared on Reddit, a social media website. It showed Pope Francis, the leader of the Catholic Church, walking in a big, white, very modern puffer jacket. In one day, it was everywhere: on Twitter, Instagram and in messages between friends.",
     "Many people thought it was real, even famous people. But the Pope never wore that jacket. The picture was made with <b>Midjourney</b>, an AI tool that creates images from a short text. The creator, a 31-year-old man from Chicago, said he only wanted to make something funny.",
     "The American TV channel NBC News called it one of the first cases of <b>misinformation</b> made by AI on a very large scale. Before, making a fake photo needed time and skills. Now, anyone could do it in a few seconds.",
     "How did people find out? Fact-checkers looked closely. Some details looked strange, like the hand holding a coffee cup. They also checked the <b>source</b>: no news agency had this photo, and the first post was in a group about AI images.",
     "Platforms and governments started to act. In February 2024, Brazil's election court (TSE) banned <b>deepfakes</b> in election campaigns and said posts made with AI must say so. In 2024, Meta started to add labels like <b>AI info</b> to AI images on Facebook and Instagram.",
     "But labels do not catch everything, and AI images get better every year. Soon, strange details like these will disappear. That is why the most important tool is not a program. It is your own thinking.",
     "Before you share, ask three questions. <b>Who</b> posted it first? <b>Where else</b> can I find this news, in a trusted source? <b>Why</b> was it made: to inform, to sell, to make people angry or to make a joke? A joke is not a problem, but a joke that people believe can become fake news."],
  facts=[("24 Mar 2023", "the photo appears"), ("Seconds", "to make a fake"), ("Feb 2024", "TSE bans deepfakes"), ("2024", "AI labels on Meta")],
  think=["Why did so many people believe the photo was real?", "Which clues showed it was made by AI? Will these clues always work?", "Write the three questions you will ask before you share a photo."],
  src="NBC News (Mar 2023); Snopes; Full Fact; TSE, Res. 23.732/2024; Meta Transparency Center."),
}

def _p(t): return f'<p style="font:400 29px/1.55 Inter;color:#1d2a24;margin:0 0 22px;break-inside:avoid-column">{t}</p>'

def news_spread(u, acc, pn):
    N = NEWS2[u]
    head = f'''<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:4px solid {G};padding-bottom:14px"><div style="font:800 46px/1 Inter;letter-spacing:-.02em;color:{G}">Explorer News <span style="font:700 20px Space Mono;letter-spacing:.15em;vertical-align:middle;margin-left:14px">SPECIAL REPORT</span></div><span style="background:{acc};color:#fff;border-radius:20px;padding:8px 20px;font:700 20px Space Mono;letter-spacing:.1em">UNIT {u}</span></div>'''
    foot = lambda n, side: f'<div style="position:absolute;left:82px;right:82px;bottom:50px;display:flex;justify-content:space-between;font:400 21px Space Mono;color:#3c5a4c"><span>THE EXPLORER</span><span>{n}</span></div>'
    wrap = lambda inner, n: f'<div style="position:absolute;inset:0;background:#dcefe2;padding:76px 82px 120px;display:flex;flex-direction:column">{inner}</div>{foot(n, 0)}'
    a = f'''{head}
<div style="font:700 22px Space Mono;letter-spacing:.14em;color:{acc};margin-top:40px">{N["tag"]}</div>
<div style="font:800 100px/1.02 Inter;letter-spacing:-.035em;color:{G};margin-top:14px">{N["head"]}</div>
<div style="font:500 36px/1.4 Inter;color:#2d4a3d;margin-top:24px;max-width:1160px">{N["dek"]}</div>
<div style="margin-top:36px">{fig(N["img1"][0], 720, N["img1"][1])}</div>
<div style="columns:2;column-gap:56px;margin-top:34px">{"".join(_p(t) for t in N["p"][:3])}</div>'''
    facts = "".join(f'<div style="flex:1;text-align:center"><div style="font:800 40px/1.1 Inter;color:#fff">{x}</div><div style="font:600 21px Inter;color:#bfe6cf;margin-top:4px">{y}</div></div>' for x, y in N["facts"])
    think = "".join(f'<li style="margin-top:16px">{q}<div style="border-bottom:2px solid #cfe3d6;height:26px"></div></li>' for q in N["think"])
    b = f'''{head}
<div style="display:flex;gap:46px;margin-top:40px"><div style="flex:1.15;columns:1">{"".join(_p(t) for t in N["p"][3:5])}</div><div style="flex:1">{fig(N["img2"][0], 600, N["img2"][1])}</div></div>
<div style="columns:2;column-gap:56px;margin-top:10px">{"".join(_p(t) for t in N["p"][5:])}</div>
<div style="font:800 44px/1.25 Inter;letter-spacing:-.01em;color:{G};border-left:10px solid {acc};padding:6px 0 6px 34px;margin:14px 0 34px">{N["quote"]}</div>
<div style="display:flex;align-items:center;background:{G};border-radius:26px;padding:26px 24px"><div style="font:700 19px Space Mono;letter-spacing:.12em;color:#bfe6cf;width:150px;padding-left:10px">KEY<br>FACTS</div>{facts}</div>
<div style="display:flex;gap:30px;margin-top:30px;flex:1"><div style="flex:1.4;background:#fff;border-radius:26px;padding:28px 32px;border-left:10px solid {acc}"><div style="font:700 20px Space Mono;letter-spacing:.12em;color:{acc}">THINK AND TALK</div><ol style="font:400 29px/1.45 Inter;margin:6px 0 0;padding-left:34px">{think}</ol></div>
<div style="flex:1;background:#eaf6ee;border-radius:26px;padding:28px 30px"><div style="font:700 20px Space Mono;letter-spacing:.12em;color:{G}">SOURCES</div><div style="font:400 22px/1.5 Inter;color:#2d4a3d;margin-top:10px">{N["src"]}</div><div style="font:400 18px/1.4 Inter;color:#6b7f75;margin-top:14px">Text written for this book, based on these sources.</div></div></div>'''
    return wrap(a, pn), wrap(b, pn + 1)
