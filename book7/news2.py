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

NEWS2 = {
 1: dict(quote="Wikipedia is a great place to start a research, not to finish it.",
  tag="15 JANUARY 2026 · THE INTERNET", head="Wikipedia turns 25",
  dek="It started as a small experiment. Today, it is one of the most visited websites in the world, and almost everything in it was written by volunteers.",
  img1=(("html", WIKI), "An example of a Wikipedia article. Every fact needs a source, and every change is saved in the history."),
  img2=(("img", "wikiglobe"), "The Wikipedia logo: a puzzle globe with letters from many writing systems."),
  p=["On 15 January 2001, Jimmy Wales and Larry Sanger started a new website. They already had an online encyclopedia written by experts, called Nupedia, but it was very slow: in its first year, it published only about 20 articles. So they tried something different: a <b>wiki</b>, a website that anyone can edit.",
     "The word <i>wiki</i> comes from Hawaiian and means <i>quick</i>. And it was quick! In a few months, volunteers wrote thousands of articles. In May 2001, the Portuguese Wikipedia started. Today, there are versions in more than 300 languages.",
     "How can a website that anyone can edit be reliable? Wikipedia has rules. Articles must have a <b>neutral point of view</b>: they present different perspectives, not the opinion of the author. And every fact must be <b>verifiable</b>: it needs a source. When a fact has no source, editors add a small warning: <i>citation needed</i>.",
     "Every change is saved in the page <b>history</b>, like the version history in Google Docs. When someone writes something false on purpose, other volunteers and special programs, called <b>bots</b>, can undo it in seconds. Some popular articles are protected, and only experienced editors can change them.",
     "In 2005, the science journal <i>Nature</i> asked experts to compare science articles from Wikipedia and from the famous <i>Encyclopaedia Britannica</i>. The experts found mistakes in both. Wikipedia had a few more, but the difference was smaller than many people expected.",
     "Wikipedia is not perfect. Some topics have more articles than others, and most editors are men from rich countries. That is why the Wikimedia community runs projects to write about women, Africa, Latin America and Indigenous peoples. Anyone, including students, can help.",
     "So, can you use Wikipedia for school research? Yes, as a <b>starting point</b>. Read the article to understand the topic, then go to the <b>References</b> at the bottom. Open the original sources, read them sideways and cite them. That is what real investigators do."],
  facts=[("2001", "Wikipedia starts"), ("300+", "languages"), ("60 million+", "articles"), ("Seconds", "to undo vandalism")],
  think=["Why did Wikipedia grow faster than Nupedia?", "What does \"citation needed\" mean, and why is it important?", "Is there a topic about Piauí or Teresina that is missing on Wikipedia? What would you write?"],
  src="Wikimedia Foundation; Nature, v. 438, p. 900-901 (2005); Wikipedia: History of Wikipedia."),
 2: dict(quote="Don't read a website from top to bottom. Leave it, and see what others say about it.",
  tag="2016-2022 · STANFORD, USA", head="Most students could not spot the ad",
  dek="Researchers tested thousands of students. Most could not tell news from ads. Then they discovered what the best fact-checkers do differently.",
  img1=(("img", "stanford"), "Stanford University, in California, where the researchers work."),
  img2=(("html", SPONSORED), "An example like the one in the test: an ad that looks like news."),
  p=["In 2016, a group of researchers at Stanford University, in the USA, wanted to know if young people can judge information online. They created short tasks and tested <b>7,804 students</b>, from middle school to university, in 12 states.",
     "In one task, middle school students looked at the home page of a news website. There was a real news story and an advertisement with the words <b>Sponsored content</b>. More than 80% of the students believed the ad was a real news story. Many did not know what <i>sponsored</i> means.",
     "The researchers wrote that the results were \"bleak\": very bad. Young people are fast with apps, but being fast is not the same as being careful. They called the skill they were testing <b>civic online reasoning</b>: the ability to judge information about society online.",
     "In 2019, they did a bigger test with 3,446 high school students. One task showed a video with people putting papers in voting boxes. The video said it was election cheating in the USA. In fact, it was filmed in Russia. More than half of the students believed it was strong evidence. Only <b>three students</b> found the real source of the video.",
     "Then the researchers compared three groups: university students, history professors and professional <b>fact-checkers</b>. They gave them websites to evaluate. The professors and the students read the websites carefully from top to bottom, and many of them were fooled.",
     "The fact-checkers did something different. After a few seconds, they left the website and opened new tabs to search about the organisation. The researchers called this <b>lateral reading</b>. The fact-checkers were faster and much more accurate than the professors.",
     "Here is the good news: these skills can be learned. In 2022, the same team taught six short lessons about lateral reading to high school students. After the lessons, the students were much better at checking websites. You are learning these skills in this unit, too."],
  facts=[("7,804", "students tested"), ("80%+", "missed the ad"), ("3 of 3,446", "found the source"), ("6 lessons", "make a difference")],
  think=["Why do you think so many students believed the ad was news?", "What do fact-checkers do that professors did not?", "Find the word <i>Sponsored</i> on a website or app you use. How easy was it to see?"],
  src="Stanford History Education Group (2016, 2019); Wineburg; McGrew (2019); Wineburg et al., Journal of Educational Psychology (2022)."),
 3: dict(quote="Two students, fifty pink shirts and one big message: we stand together.",
  tag="SEPTEMBER 2007 · NOVA SCOTIA, CANADA", head="The day a school turned pink",
  dek="A new student was bullied because of the colour of his shirt. Two older students had an idea, and it became a day celebrated around the world.",
  img1=(("img", "pinkcrowd"), "Illustration: the morning when hundreds of students came to school in pink."),
  img2=(("html", SHIRT), "Pink Shirt Day became a symbol against bullying."),
  p=["It was the first day of school at Central Kings Rural High School, in a small town in Nova Scotia, Canada, in September 2007. A boy in Grade 9 arrived wearing a <b>pink shirt</b>. Some older students called him names, said pink was not for boys and threatened to hit him.",
     "Two students in Grade 12, <b>David Shepherd</b> and <b>Travis Price</b>, heard about it. They were angry. \"I've had enough,\" one of them said later. They did not want to fight. They wanted to send a message that everybody could see.",
     "That evening, they went to a discount store and bought <b>50 pink shirts</b>. Then they sent messages to their classmates and asked them to wear pink the next day. They planned to give the shirts to anyone who wanted to join.",
     "The next morning, they stood at the school entrance with the shirts. They did not need many: <b>hundreds of students</b> arrived wearing pink. Some wore pink from head to toe. The boy who was bullied walked into a pink school. People said he looked like a big weight had been taken off his shoulders.",
     "The bullies saw that the whole school was against them. The story appeared in the Canadian news, and the province of Nova Scotia created an anti-bullying day. Today, <b>Pink Shirt Day</b> happens every year on the last Wednesday of February, in Canada and in schools in many countries.",
     "Shepherd and Price were not teachers or famous people. They were <b>upstanders</b>: bystanders who decided to act. They did not use violence or insults. They used creativity, communication and their community. Their message was simple: you are not alone.",
     "In Brazil, we have our own day: <b>7 April</b>, the National Day to Fight Bullying and Violence at School. What can our school do on that day? Your podcast is one answer. Like two pink shirts, one good idea can change a whole school."],
  facts=[("2007", "the first pink day"), ("50", "shirts bought"), ("Hundreds", "students in pink"), ("7 April", "Brazil's day")],
  think=["Why was the idea of the pink shirts so powerful?", "What makes Shepherd and Price upstanders?", "Plan a simple action for 7 April at our school. What would you do?"],
  src="CBC News (Sept 2007); Pink Shirt Day (pinkshirtday.ca); Brasil, Lei 13.277/2016 and Lei 14.811/2024."),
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
