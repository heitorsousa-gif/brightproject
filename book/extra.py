# Páginas extras: HOW-TO (prints desenhados do Google Workspace) e INSIDE THE MACHINE (exemplos visuais)

CSS = r"""
.win *{position:relative}
.win{border:3px solid #d9d4c5;border-radius:18px;overflow:hidden;background:#fff;box-shadow:0 12px 30px rgba(0,0,0,.08);position:relative;font-family:Inter}
.win .bar{background:#eef0f3;padding:12px 18px;display:flex;align-items:center;gap:12px}
.win .dots{display:flex;gap:8px}.win .dots i{width:14px;height:14px;border-radius:50%;background:#d0d3d8;display:block}
.win .addr{flex:1;background:#fff;border-radius:20px;padding:8px 20px;font:400 19px Inter;color:#444;display:flex;gap:10px;align-items:center}
.win .app{display:flex;min-height:200px}
.co{position:absolute;width:44px;height:44px;border-radius:50%;background:#e07a5f;color:#fff;font:800 24px Inter;display:flex;align-items:center;justify-content:center;border:4px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.25);z-index:5}
.win .co{border-radius:50%!important;padding:0!important;width:44px;height:44px;font-size:22px!important}
.steps{display:grid;grid-template-columns:1fr 1fr;gap:18px 34px;margin-top:30px}
.steps div{display:flex;gap:16px;align-items:flex-start;font:400 25px/1.4 Inter}
.steps div b.n{flex:0 0 46px;height:46px;border-radius:50%;background:#e07a5f;color:#fff;font:800 22px Inter;display:flex;align-items:center;justify-content:center}
.gbtn{background:#c2e7ff;border-radius:18px;padding:16px 26px;font:600 22px Inter;display:inline-flex;gap:12px;align-items:center}
.gside div{padding:10px 22px;font:400 20px Inter;color:#333;border-radius:0 20px 20px 0}
.gside .on{background:#d3e3fd;font-weight:600}
.menu{position:absolute;background:#fff;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.2);padding:8px 0;font:400 20px Inter}
.menu div{padding:10px 26px}.menu .hl{background:#e8f0fe}
.folder{border:2px solid #e3e3e3;border-radius:12px;padding:14px 18px;font:500 19px Inter;display:flex;gap:12px;align-items:center;background:#f8f9fa}
.folder:before{content:"";width:28px;height:22px;background:#5f6368;border-radius:3px}
.tool{display:flex;gap:6px;align-items:center;background:#edf2fa;border-radius:24px;padding:8px 16px;font:400 19px Inter;color:#333}
.tool span{padding:4px 10px;border-radius:6px;white-space:nowrap}
.docpage{background:#fff;margin:24px auto;width:78%;min-height:300px;box-shadow:0 1px 4px rgba(0,0,0,.2);padding:40px 50px}
.cell{border:1px solid #e0e0e0;padding:6px 10px;font:400 18px Inter;height:40px}
.calc{width:100%;border-collapse:collapse;margin-top:16px}
.calc td,.calc th{border:2px solid #d9d4c5;padding:12px 14px;font:400 23px Inter;text-align:center}
.calc th{background:#16161a;color:#fff;font:700 18px 'Space Mono';letter-spacing:.06em}
.calc td:first-child{text-align:left;font-weight:600}
.chat{border-radius:20px;background:#faf6ea;padding:22px}
.chat .m{border-radius:18px;padding:14px 18px;font:400 22px/1.4 Inter;margin:10px 0;max-width:92%}
.chat .j{background:#fff;border:2px solid #d9d4c5}
.chat .a{background:var(--acc);color:var(--fg);margin-left:auto}
.bars div{display:flex;align-items:center;gap:14px;margin:10px 0;font:600 23px Inter}
.bars div span.b{height:36px;border-radius:8px;background:var(--acc)}
.ins .intro{font-size:31px;line-height:1.5}
.ins .calc td{font-size:27px;padding:18px 14px}.ins .calc th{font-size:20px;padding:16px}
.ins .chat .m{font-size:26px}.ins .bars div{font-size:28px;margin:16px 0}.ins .bars div span.b{height:44px}
.ins .chal p{font-size:28px}.ins .talk li{font-size:29px}
.chal{border:4px dashed var(--acc);border-radius:22px;padding:28px 32px;margin-top:auto}
.chal p{font:400 25px/1.45 Inter;margin-top:10px}
"""

def m(n, t=-24, l=-24):
    return f'<span class="co" style="position:absolute;top:{t}px;left:{l}px">{n}</span>'

def callout(n, top, left):
    return f'<span class="co" style="top:{top}px;left:{left}px">{n}</span>'

def chrome(url, inner, h=None):
    st = f' style="height:{h}px"' if h else ""
    return f'<div class="win"{st}><div class="bar"><div class="dots"><i></i><i></i><i></i></div><div class="addr">🔒 {url}</div><span style="font:400 26px Inter;color:#555">⋮⋮⋮</span><span style="width:34px;height:34px;border-radius:50%;background:#4c9f9a;color:#fff;font:700 17px Inter;display:flex;align-items:center;justify-content:center">A</span></div>{inner}</div>'

def steps(arr):
    return '<div class="steps">' + "".join(f'<div><b class="n">{k+1}</b><span>{s}</span></div>' for k, s in enumerate(arr)) + "</div>"

def head(kick, title, lead):
    return f'<div class="kick">{kick}</div><h2 class="lt">{title}</h2><div class="intro">{lead}</div>'

APPS = [("Gmail", "#ea4335"), ("Drive", "#1fa463"), ("Docs", "#4285f4"), ("Sheets", "#0f9d58"), ("Slides", "#f4b400"), ("Forms", "#7248b9"), ("Classroom", "#1e8e3e"), ("Calendar", "#4285f4"), ("Meet", "#00897b")]


import os as _os2, json as _json2
def real_print(name, fallback_html):
    """Use a real screenshot img/print/<name>.png (with callouts from img/print/callouts.json) when it exists."""
    base = _os2.path.dirname(__file__)
    p = _os2.path.join(base, "img", "print", f"{name}.png")
    if not _os2.path.exists(p):
        return fallback_html
    cj = _os2.path.join(base, "img", "print", "callouts.json")
    co = _json2.load(open(cj)).get(name, []) if _os2.path.exists(cj) else []
    def _mk(c):
        if len(c) == 3:
            n, x, y = c
            return f'<span class="co" style="position:absolute;left:calc({x}% - 22px);top:calc({y}% - 22px)">{n}</span>'
        n, x1, y1, x2, y2 = c
        box = f'<span style="position:absolute;left:{x1}%;top:{y1}%;width:{x2-x1}%;height:{y2-y1}%;border:4px solid #e07a5f;border-radius:10px;box-shadow:0 0 0 3px rgba(255,255,255,.85)"></span>'
        tag = f'<span class="co" style="position:absolute;left:max(0px,calc({x1}% - 40px));top:max(0px,calc({y1}% - 20px));width:36px;height:36px;font-size:19px">{n}</span>'
        return box + tag
    marks = "".join(_mk(c) for c in co)
    src = _json2.load(open(_os2.path.join(base, "img", "print", "sources.json"))).get(name, "") if _os2.path.exists(_os2.path.join(base, "img", "print", "sources.json")) else ""
    cr = f'<div style="font:400 16px Inter;color:#6b6658;margin-top:6px">Screenshot: Google {name.capitalize()}. Frame from a YouTube tutorial (youtu.be/{src.rsplit("_",1)[0]}). See References.</div>' if src else ""
    return f'<div style="margin-top:40px"><div style="position:relative;border:3px solid #d9d4c5;border-radius:18px;overflow:hidden"><img src="img/print/{name}.png" style="width:100%;display:block">{marks}</div>{cr}</div>'


def _apps_print():
    import os as _o
    if not _o.path.exists(_o.path.join(_o.path.dirname(__file__), "img", "print", "apps.png")):
        return ""
    co = _json2.load(open(_o.path.join(_o.path.dirname(__file__), "img", "print", "callouts.json"))).get("apps", [])
    marks = "".join(f'<span style="position:absolute;left:{x1}%;top:{y1}%;width:{x2-x1}%;height:{y2-y1}%;border:4px solid #e07a5f;border-radius:10px;box-shadow:0 0 0 3px rgba(255,255,255,.85)"></span><span class="co" style="position:absolute;left:max(0px,calc({x1}% - 30px));top:max(0px,calc({y1}% - 16px));width:36px;height:36px;font-size:19px">{n}</span>' for n, x1, y1, x2, y2 in co)
    items = [("A", "Click the <b>nine dots</b> at the top right of any Google page."), ("B", "<b>Gmail</b>: send and read emails."), ("C", "<b>Drive</b>: keep all your files."), ("D", "<b>Docs</b>: write texts."), ("E", "<b>Sheets</b>: make tables and charts."), ("F", "<b>Slides</b>: make presentations."), ("G", "<b>Forms</b>: make quizzes and surveys.")]
    li = "".join(f'<div style="display:flex;gap:16px;align-items:flex-start;margin-bottom:14px"><span class="co" style="position:static;flex:none;width:40px;height:40px;font-size:20px">{a}</span><span style="font:400 24px/1.4 Inter">{b}</span></div>' for a, b in items)
    return f'''<div style="margin-top:36px;display:flex;gap:40px;align-items:flex-start">
<div style="width:440px;flex:none"><div style="position:relative;border:3px solid #d9d4c5;border-radius:18px;overflow:hidden"><img src="img/print/apps.png" style="width:100%;display:block">{marks}</div>
<div style="font:400 15px Inter;color:#6b6658;margin-top:6px">Screenshot: Google apps menu. Frame from a YouTube tutorial (youtu.be/dR1SMHTYFrs). See References.</div></div>
<div style="flex:1"><div style="font:800 34px Inter;margin:6px 0 22px">Where are the Google apps?</div>{li}</div></div>'''

def howto(n):
    APPS_PRINT = _apps_print()
    if n == 3:
        drive = f'''<div class="app" style="height:760px">
<div class="gside" style="width:300px;padding:20px 0;border-right:1px solid #eee"><div style="padding:6px 22px 18px"><span class="gbtn">{m(1)}＋ New</span></div><div class="on">My Drive</div><div>Shared with me</div><div>Recent</div><div>Starred</div><div>Trash</div><div style="color:#666;font-size:17px;margin-top:20px">15 GB storage</div></div>
<div style="flex:1;padding:24px 30px"><div style="font:400 30px Inter;margin-bottom:22px">My Drive</div><div style="font:600 17px Inter;color:#666;margin-bottom:12px">Folders</div>
<div style="display:grid;grid-template-columns:270px;gap:14px"><div class="folder" style="border-color:#1a73e8;background:#e8f0fe">{m(3,-10,-30)}DIGITAL LITERACY G6</div><div class="folder">English</div><div class="folder">Science</div></div>
<div style="font:600 17px Inter;color:#666;margin:26px 0 12px">Files</div><div style="display:grid;grid-template-columns:270px;gap:14px"><div class="folder" style="background:#fff">{m(5,-10,-30)}About Me – Ana</div><div class="folder" style="background:#fff">Class Survey</div></div></div>
<div class="menu" style="top:140px;left:8px;width:330px"><div class="hl">{m(2,0,270)}📁 New folder</div><div>⬆ File upload</div><div>⬆ Folder upload</div><div style="border-top:1px solid #eee">Google Docs</div><div>Google Sheets</div><div>Google Slides</div><div>Google Forms</div></div>
<div class="menu" style="top:96px;right:16px;width:330px;padding:18px;display:grid;grid-template-columns:repeat(3,1fr);gap:14px">{m(4,-20,-20)}{"".join(f'<div style="text-align:center;padding:6px;font-size:16px"><div style="width:52px;height:52px;border-radius:14px;background:{c};margin:0 auto 6px;color:#fff;font:800 22px Inter;display:flex;align-items:center;justify-content:center">{a[0]}</div>{a}</div>' for a, c in APPS)}</div>
</div>'''
        body = head("WORKSPACE HOW-TO", "Google Drive, step by step", "Look at the screen. Each number shows a step. Follow them on your computer.") + \
               real_print("drive", f'<div style="margin-top:40px;zoom:1.3">{chrome("drive.google.com", drive)}</div>') + \
               steps(["Click <b>+ New</b> in the top left corner.", "Choose <b>New folder</b>. Type the name DIGITAL LITERACY G6 and click Create.", "Double-click the folder to open it. Save all your Digital Literacy files here.", "Click the <b>nine dots</b> to open other Google apps, like Docs or Gmail.", "To share a file: right-click it → <b>Share</b> → type your teacher's email.", "Delete by mistake? Open <b>Trash</b> and click Restore."]) + \
               APPS_PRINT + \
               '<div class="box" style="border-color:#4285f4;margin-top:auto"><div class="tag" style="background:#4285f4">TIP</div><p>Give your files clear names: <b>Lesson 5 – About Me – Ana 6A</b>. A good name helps you and your teacher find the file fast.</p></div>'
        return body
    if n == 4:
        g = f'''<div class="app" style="height:860px">
<div class="gside" style="width:280px;padding:20px 0;border-right:1px solid #eee"><div style="padding:6px 22px 18px"><span class="gbtn" style="background:#c2e7ff">{m(1)}✎ Compose</span></div><div class="on">Inbox <b style="float:right">3</b></div><div>Starred</div><div>Sent</div><div>Drafts</div><div>Spam</div></div>
<div style="flex:1">{"".join(f'<div style="display:flex;gap:20px;padding:16px 24px;border-bottom:1px solid #eee;font:{w} 19px Inter"><span style="width:200px">{a}</span><span style="flex:1">{b}</span><span>{c}</span></div>' for a, b, c, w in [("Classroom", "New material: Lesson 4", "9:15", 700), ("Prof. Heitor", "Welcome to Digital Literacy!", "Mon", 700), ("Brightbee School", "School calendar 2027", "Feb 3", 400), ("Carla (6A)", "Our class survey", "Feb 1", 400)])}</div>
<div style="position:absolute;right:30px;bottom:24px;width:660px;border-radius:12px 12px 0 0;box-shadow:0 8px 30px rgba(0,0,0,.25);background:#fff;font:400 20px Inter;overflow:hidden">
<div style="background:#f2f6fc;padding:12px 18px;font-weight:600;display:flex;justify-content:space-between"><span>New Message</span><span>_ ⤢ ✕</span></div>
<div style="padding:12px 18px;border-bottom:1px solid #eee">{m(2,4,-6)}<span style="color:#666;margin-left:40px">To</span>&nbsp; prof.heitor@school.com</div>
<div style="padding:12px 18px 12px 58px;border-bottom:1px solid #eee">{m(3,4,-6)}Question about Lesson 4</div>
<div style="padding:16px 18px 16px 58px;line-height:1.5;height:190px">{m(4,10,-6)}Dear Professor Heitor,<br>I am writing to ask a question about...<br><br>Best regards,<br>Ana Souza · 6A</div>
<div style="padding:12px 18px;display:flex;gap:16px;align-items:center"><span style="background:#0b57d0;color:#fff;border-radius:20px;padding:9px 28px;font-weight:600">{m(6,-30,-20)}Send</span><span>A</span><span style="font-size:24px">{m(5,-50,-8)}📎</span><span>🔗</span><span>😊</span></div></div>
</div>'''
        return head("WORKSPACE HOW-TO", "Gmail, step by step", "Follow the numbers to write and send your first email.") + \
               real_print("gmail", f'<div style="margin-top:40px;zoom:1.3">{chrome("mail.google.com", g)}</div>') + \
               steps(["Click <b>Compose</b>. A new window opens.", "<b>To:</b> type the email address. Check every letter!", "<b>Subject:</b> write a short title.", "Write the greeting, the message, the closing and your name.", "Click the <b>paper clip</b> to attach a file from your computer or Drive.", "Read everything again, then click <b>Send</b>."]) + \
               '<div class="box" style="border-color:#4285f4;margin-top:auto"><div class="tag" style="background:#4285f4">TIP</div><p>Made a mistake? Click <b>Undo</b> in the black box at the bottom of the screen. You have a few seconds!</p></div>'
    if n == 5:
        d = f'''<div style="padding:12px 24px;display:flex;align-items:center;gap:16px;border-bottom:1px solid #eee"><span style="width:40px;height:52px;background:#4285f4;border-radius:5px"></span><div><div style="font:400 24px Inter;border:2px solid #1a73e8;padding:2px 8px;border-radius:4px">{m(1,-12,-58)}About Me – Ana</div><div style="font:400 17px Inter;color:#444;margin-top:6px;word-spacing:14px">File Edit View Insert Format Tools Extensions Help</div></div><span style="margin-left:auto;background:#c2e7ff;border-radius:22px;padding:12px 28px;font:600 20px Inter">{m(5,-26,-26)}🔒 Share</span></div>
<div style="padding:10px 24px"><div class="tool"><span>↶ ↷</span><span>🖨</span><span>100%</span>|<span style="border:2px solid #1a73e8">{m(2,44,10)}Title ▾</span>|<span>Inter ▾</span>|<span>− 26 +</span>|<span>{m(3,44,-4)}<b>B</b></span><span><i>I</i></span><span><u>U</u></span><span style="color:#d93025">A</span>|<span>🔗</span><span style="border:2px solid #1a73e8">{m(4,44,-4)}🖼</span>|<span>≡ ≡ ≡</span></div></div>
<div style="background:#f8f9fa;padding:10px 0 30px"><div class="docpage"><div style="font:400 40px Inter">About Me</div><div style="font:400 24px Inter;color:#666;margin:10px 0 20px">Ana Souza · Grade 6A</div><div style="font:700 24px Inter;margin-bottom:8px">My family</div><div style="font:400 19px/1.6 Inter;color:#333">I live in Teresina with my parents and my brother. We love <b>football</b> and music...</div><div style="display:flex;gap:20px;margin-top:20px"><div style="width:160px;height:110px;background:#e6f2f1;border-radius:6px;display:flex;align-items:center;justify-content:center;font:400 40px Inter">🖼</div><div style="flex:1;font:400 19px/1.6 Inter;color:#333"><b style="font-size:24px">My hobbies</b><br>I like drawing and playing video games with my friends...</div></div></div></div>
'''
        return head("WORKSPACE HOW-TO", "Google Docs, step by step", "This is the Docs screen. Find each tool with the numbers.") + \
               real_print("docs", f'<div style="margin-top:40px;zoom:1.45">{chrome("docs.google.com", d)}</div>') + \
               steps(["Click the name to <b>rename</b> your document.", "<b>Styles</b>: choose Title, Heading 1 or Normal text.", "<b>B</b> bold · <i>I</i> italic · <u>U</u> underline (Ctrl + B, I, U).", "<b>Insert → Image</b> to add a picture.", "<b>Share</b>: type your teacher's email and choose Editor or Viewer.", "Docs saves alone. Check the cloud icon: <i>Saved to Drive</i>."]) + \
               '<div class="box" style="border-color:#4285f4;margin-top:auto"><div class="tag" style="background:#4285f4">TIP</div><p>Use <b>Format → Paragraph styles</b> for titles and headings. Docs then creates an outline on the left, like a contents page!</p></div>'
    if n == 6:
        f_ = f'''<div style="background:#f0ebf8;padding:20px 30px;display:flex;flex-direction:column;gap:16px">
<div style="display:flex;justify-content:space-between;font:600 20px Inter"><span style="color:#7248b9">Questions &nbsp; <span style="color:#555;font-weight:400">{m(4,-10,168)}Responses (24)</span></span><span style="background:#7248b9;color:#fff;border-radius:6px;padding:8px 22px">{m(5,-20,-40)}Send</span></div>
<div style="background:#fff;border-radius:10px;border-top:10px solid #7248b9;padding:20px 26px"><div style="font:400 30px Inter">Our Class Survey</div><div style="font:400 18px Inter;color:#666">6A · Digital Literacy</div></div>
<div style="background:#fff;border-radius:10px;border-left:6px solid #4285f4;padding:20px 26px;display:flex;gap:30px"><div style="flex:1"><div style="font:400 22px Inter;background:#f1f3f4;padding:12px">{m(2,-30,-40)}What is your favourite sport?</div><div style="font:400 20px/2 Inter;margin-top:10px">○ Football<br>○ Volleyball<br>○ Swimming<br>○ Add option</div></div><div><span style="border:1px solid #ccc;border-radius:6px;padding:10px 18px;font:400 19px Inter">{m(1,-34,-20)}◉ Multiple choice ▾</span></div><div style="font:400 40px Inter;color:#666">{m(3,-30,10)}⊕</div></div></div>
'''
        sh = '<div style="display:flex;gap:24px;padding:20px"><table style="border-collapse:collapse">' + \
             "".join(f'<tr>{"".join(f"<td class=cell style=width:{w}px;{bg}>{x}</td>" for x, w, bg in r)}</tr>' for r in [[("", 50, "background:#f1f3f4"), ("A", 220, "background:#f1f3f4"), ("B", 120, "background:#f1f3f4")], [("1", 50, "background:#f1f3f4"), ("<b>Sport</b>", 220, ""), ("<b>Votes</b>", 120, "")], [("2", 50, "background:#f1f3f4"), ("Football", 220, ""), ("12", 120, "")], [("3", 50, "background:#f1f3f4"), ("Volleyball", 220, ""), ("7", 120, "")], [("4", 50, "background:#f1f3f4"), ("Swimming", 220, ""), ("5", 120, "")]]) + \
             '</table><div style="flex:1">' + m(6,-10,-10) + '<svg viewBox="0 0 520 260" style="width:100%;height:260px"><text x="10" y="26" font-family="Inter" font-weight="700" font-size="22">Favourite sports · 6A</text>' + \
             "".join(f'<rect x="{40+k*160}" y="{240-v*15}" width="110" height="{v*15}" fill="{c}" rx="6"/><text x="{95+k*160}" y="{232-v*15}" text-anchor="middle" font-family="Inter" font-size="20" font-weight="700">{v}</text>' for k, (v, c) in enumerate([(12, "#0f9d58"), (7, "#f5b700"), (5, "#e07a5f")])) + '</svg></div></div>'
        return head("WORKSPACE HOW-TO", "Forms and Sheets, step by step", "Create a form, collect answers, and turn them into a chart.") + \
               real_print("forms", f'<div style="margin-top:40px;zoom:1.15">{chrome("docs.google.com/forms", f_)}</div>') + f'<div style="margin-top:24px;zoom:1.15">{chrome("docs.google.com/spreadsheets", sh)}</div>' + \
               steps(["Choose the question type: <b>Multiple choice</b>.", "Write the question and the options.", "Click <b>⊕</b> to add a new question.", "<b>Responses</b> → Link to Sheets: answers go to a spreadsheet.", "Click <b>Publish</b>, then send or copy the link for your classmates.", "In Sheets, select the data → <b>Insert → Chart</b>."])
    return ""

def inside(n, acc):
    if n == 7:
        return head("INSIDE THE MACHINE", "How does a chatbot write?", "A chatbot does not think about the answer. It predicts the next word, again and again.") + \
            '''<div style="display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:30px"><div class="chat"><div class="lab">Player A</div><div class="m j">What did you have for breakfast?</div><div class="m a">Bread with butter and coffee with milk. My mum makes it every morning, but today I was late, haha!</div><div class="m j">What is 3,487 × 29?</div><div class="m a">Hmm, I need a calculator for that! 😅</div></div>
<div class="chat"><div class="lab">Player B</div><div class="m j">What did you have for breakfast?</div><div class="m a">I had a delicious breakfast with bread, fruit and juice. Breakfast is the most important meal of the day.</div><div class="m j">What is 3,487 × 29?</div><div class="m a">3,487 × 29 = 101,123.</div></div></div>
<div class="talk" style="margin-top:26px"><div class="lab">Your turn</div><ol><li>Which player is the machine? Find two clues.</li><li>Can a machine pretend to make mistakes on purpose?</li></ol></div>
<div class="lab" style="margin-top:34px">Guess the next word</div><div style="font:700 34px Inter;margin-top:12px">"The cat is sleeping on the ___"</div>
<div class="bars" style="margin-top:14px">''' + "".join(f'<div><span style="width:120px">{w}</span><span class="b" style="width:{p*14}px"></span><span>{p}%</span></div>' for w, p in [("sofa", 41), ("bed", 33), ("floor", 15), ("roof", 8), ("pizza", 1)]) + '''</div>
<div class="intro" style="margin-top:14px">A chatbot learned these chances from billions of sentences. It chooses a likely word, adds it, and predicts the next one. It sounds intelligent, but it is <b>statistics</b>, not understanding.</div>
<div class="chal"><div class="lab">Challenge</div><p>Write a sentence where a machine would guess the wrong word, because only <b>you</b> know the answer. Example: "My best friend's name is ___".</p></div>'''
    if n == 8:
        def bx(x, y, w, h, t, kind="r", fill="#fff"):
            if kind == "d":
                return f'<polygon points="{x+w/2},{y} {x+w},{y+h/2} {x+w/2},{y+h} {x},{y+h/2}" fill="#e6f2f1" stroke="#4c9f9a" stroke-width="5"/><text x="{x+w/2}" y="{y+h/2+10}" text-anchor="middle" font-family="Inter" font-size="30" font-weight="800">{t}</text>'
            rx = 50 if kind == "o" else 16
            return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="#16161a" stroke-width="4"/><text x="{x+w/2}" y="{y+h/2+10}" text-anchor="middle" font-family="Inter" font-size="30" font-weight="700">{t}</text>'
        ar = lambda x1, y1, x2, y2: f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#16161a" stroke-width="4" marker-end="url(#ah)"/>'
        svg = f'''<svg viewBox="0 0 1246 600" style="width:100%;margin-top:30px"><defs><marker id="ah" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#16161a"/></marker></defs>
{bx(120,10,320,100,"START","o","#f5b700")}{ar(280,110,280,160)}{bx(100,160,360,100,"Type the password")}{ar(280,260,280,300)}
{bx(90,300,380,190,"Is it correct?","d")}{ar(470,395,640,395)}<text x="530" y="380" font-family="Inter" font-size="28" font-weight="800" fill="#4c9f9a">YES</text>
{bx(640,345,340,100,"Open the account","r","#e6f2f1")}{ar(810,445,810,500)}{bx(700,500,220,90,"END","o","#f5b700")}
<path d="M90,395 L30,395 L30,210 L96,210" fill="none" stroke="#e07a5f" stroke-width="4" marker-end="url(#ah)"/><text x="0" y="530" font-family="Inter" font-size="28" font-weight="800" fill="#e07a5f">NO: try again</text></svg>'''
        legend = '<div style="display:flex;gap:30px;margin-top:20px">' + "".join(f'<div style="display:flex;gap:14px;align-items:center;font:400 26px Inter">{s}<span>{t}</span></div>' for s, t in [('<span style="width:60px;height:34px;border-radius:17px;background:#f5b700;display:block"></span>', "start / end"), ('<span style="width:60px;height:34px;border:3px solid #16161a;border-radius:6px;display:block"></span>', "an action"), ('<span style="width:40px;height:40px;transform:rotate(45deg);border:3px solid #4c9f9a;background:#e6f2f1;display:block"></span>', "a question (IF)")]) + "</div>"
        grid = '<div style="display:grid;grid-template-columns:repeat(4,110px);gap:8px;margin-top:14px">' + "".join(f'<div style="width:110px;height:110px;border-radius:14px;background:{"#16161a" if c=="#" else ("#f5b700" if c=="S" else ("#4c9f9a" if c=="E" else "#faf6ea"))};color:#fff;font:800 40px Inter;display:flex;align-items:center;justify-content:center">{"🤖" if c=="S" else ("★" if c=="E" else "")}</div>' for c in "S.#.#..#...#..#E") + '</div>'
        return head("INSIDE THE MACHINE", "An algorithm in action", "Programmers draw algorithms as <b>flowcharts</b>. Each shape has a meaning. Follow the arrows: this is how a login works.") + svg + legend + \
            f'''<div style="display:flex;gap:40px;margin-top:40px"><div>{grid}</div><div style="flex:1"><div class="lab">Program the robot</div><p class="intro">The robot 🤖 starts facing right and must reach the star ★. Black squares are walls. Use only <b>FORWARD</b>, <b>TURN LEFT</b> and <b>TURN RIGHT</b>.</p><div class="lines" style="margin:20px 0 0;height:240px;flex:none"></div></div></div>
<div class="chal"><div class="lab">Debug it!</div><p>This algorithm has a bug: <i>1. Put on your shoes. 2. Put on your socks. 3. Tie the laces.</i> Find it and fix it.</p></div>'''
    if n == 9:
        ins = [("Pointy ears?", 2, "#4c9f9a"), ("Whiskers?", 1, "#4c9f9a"), ("Barks?", -3, "#e07a5f")]
        neu = '<svg viewBox="0 0 1246 400" style="width:100%;margin-top:30px">' + \
            "".join(f'<line x1="360" y1="{70+k*130}" x2="760" y2="200" stroke="{c}" stroke-width="7"/><rect x="520" y="{92+k*70}" width="96" height="52" rx="12" fill="#fff" stroke="{c}" stroke-width="4"/><text x="568" y="{128+k*70}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="{c}">{"+" if w>0 else ""}{w}</text>' for k, (t, w, c) in enumerate(ins)) + \
            "".join(f'<rect x="20" y="{30+k*130}" width="340" height="80" rx="40" fill="#e6f2f1" stroke="#4c9f9a" stroke-width="4"/><text x="190" y="{80+k*130}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30">{t}</text>' for k, (t, w, c) in enumerate(ins)) + \
            '<circle cx="840" cy="200" r="86" fill="#16161a"/><text x="840" y="192" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="#fff">NEURON</text><text x="840" y="232" text-anchor="middle" font-family="Inter" font-weight="700" font-size="17" fill="#f5b700">adds the points</text>' + \
            '<line x1="926" y1="200" x2="990" y2="200" stroke="#16161a" stroke-width="5"/><rect x="990" y="130" width="240" height="140" rx="24" fill="#f5b700"/><text x="1110" y="190" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30">2 or more:</text><text x="1110" y="232" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30">CAT!</text></svg>'
        rows = [("🐱 Cat", "✔", "✔", "✘", "2 + 1 = <b>3</b>", "CAT ✔"), ("🐶 Dog", "✘", "✔", "✔", "1 − 3 = <b>−2</b>", "not a cat ✔"), ("🦊 Fox", "✔", "✔", "✘", "2 + 1 = <b>3</b>", "CAT ✘ wrong!")]
        tb = '<table class="calc"><tr><th>ANIMAL</th><th>EARS +2</th><th>WHISKERS +1</th><th>BARKS −3</th><th>POINTS</th><th>ANSWER</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        return head("INSIDE THE MACHINE", "How a neuron decides", "An artificial neuron is like a judge that gives points. Each clue (✔) gives points. Some clues give <b>minus</b> points. Then the neuron adds everything.") + neu + tb + \
            '<div class="intro" style="margin-top:24px">The neuron made a mistake with the fox! When this happens during <b>training</b>, the computer changes the points a little and tries again. A real neural network has millions of neurons like this one, connected in layers.</div>' + \
            '<div style="display:flex;gap:30px;align-items:center;margin-top:30px;background:#fff;border:3px solid #d9d4c5;border-radius:24px;padding:24px 30px"><img src="img/neural.svg" style="width:380px;height:240px;object-fit:contain"><div><div class="lab">Neurons in layers</div><p style="font:400 28px/1.45 Inter;margin:8px 0 0">Each circle is a neuron like ours. The first layer looks at small clues, the next layers join them into bigger ideas, and the last layer gives the answer: <b>cat</b> or <b>not a cat</b>.</p></div></div>' + \
            '<div class="chal"><div class="lab">Be the trainer</div><p>Add a new clue to help the neuron tell a cat from a fox, like <i>"Lives in houses?"</i>. How many points would you give it? Test the fox again.</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    if n == 10:
        rows = [("😂 Funny cat video", "50", "5", "50 + 10 = <b>60</b>"), ("🎂 Your friend's birthday", "30", "1", "30 + 2 = <b>32</b>"), ("😱 Shocking fake news", "20", "40", "20 + 80 = <b>100</b>")]
        tb = '<table class="calc"><tr><th>POST</th><th>LIKES ×1</th><th>SHARES ×2</th><th>POINTS</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        feed = '<div style="display:flex;flex-direction:column;gap:16px;width:480px">' + "".join(f'<div style="border:2px solid #d9d4c5;border-radius:16px;padding:22px;display:flex;gap:18px;align-items:center"><span style="font:800 40px Inter;color:{acc}">{k+1}º</span><div style="width:80px;height:80px;border-radius:14px;background:#fbe9e3;display:flex;align-items:center;justify-content:center;font-size:40px">{e}</div><span style="font:600 26px Inter">{t}</span></div>' for k, (e, t) in enumerate([("😱", "Fake news · 100"), ("😂", "Cat video · 60"), ("🎂", "Birthday · 32")])) + "</div>"
        return head("INSIDE THE MACHINE", "How the feed chooses", "Imagine a simple algorithm. It gives points to every post. The post with the most points goes to the top of your feed.") + \
            '<div class="box" style="border-color:var(--acc);margin-top:44px"><div class="tag" style="background:var(--acc)">THE RULE</div><p style="font:800 38px Inter">POINTS = likes + shares × 2</p></div>' + tb + \
            f'<div style="display:flex;gap:40px;margin-top:34px;align-items:flex-start">{feed}<div style="flex:1"><div class="lab">Your feed</div><p class="intro">The fake news is first and your friend\'s birthday is last! Shares count double, and people share more when they are angry or surprised.</p><p class="intro">Real apps use many more clues, like how long you watch. But the idea is the same: <b>attention = points</b>.</p></div></div>' + \
            '<div class="chal"><div class="lab">Design a fairer rule</div><p>Change the rule so that posts from friends get more points. Write your rule and calculate again.</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    if n == 11:
        lv = [1, 3, 9]
        svg = '<svg viewBox="0 0 1246 360" style="width:100%;margin-top:30px">'
        pos = {}
        for L_, cnt in enumerate(lv):
            for i in range(cnt):
                x = 60 + (i + .5) * (1126 / cnt); y = 50 + L_ * 140
                pos[(L_, i)] = (x, y)
                if L_ > 0:
                    px, py = pos[(L_ - 1, i // 3)]
                    svg += f'<line x1="{px:.0f}" y1="{py:.0f}" x2="{x:.0f}" y2="{y:.0f}" stroke="#d9d4c5" stroke-width="4"/>'
        for (L_, i), (x, y) in pos.items():
            r = [36, 30, 24][L_]; em = ["😀", "🙂", "🙂"][L_]
            svg += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="{"#16161a" if L_==0 else acc}"/><text x="{x:.0f}" y="{y+9:.0f}" text-anchor="middle" font-size="{r}">{em}</text>'
        svg += '<text x="20" y="62" font-family="Inter" font-weight="800" font-size="28">YOU</text><text x="20" y="202" font-family="Inter" font-weight="800" font-size="28" fill="' + acc + '">3</text><text x="20" y="342" font-family="Inter" font-weight="800" font-size="28" fill="' + acc + '">9</text></svg>'
        rows = [(1, "3"), (2, "9"), (3, "27"), (4, "81"), (5, "243")]
        tb = '<table class="calc" style="width:440px"><tr><th>ROUND</th><th>NEW PEOPLE</th></tr>' + "".join(f"<tr><td>{a}</td><td>{b}</td></tr>" for a, b in rows) + "</table>"
        return head("INSIDE THE MACHINE", "The maths of going viral", "You post something. Three friends share it. Each of them makes three more people share it. Every round, the number is <b>× 3</b>.") + svg + \
            f'<div style="display:flex;gap:40px;margin-top:20px">{tb}<div style="flex:1"><div class="box" style="border-color:var(--acc);margin-top:24px"><div class="tag" style="background:var(--acc)">ROUND 10</div><p style="font:800 54px Inter">59,049 people</p><p>That is more than all the people in a big football stadium!</p></div><p class="intro" style="margin-top:20px">This is <b>exponential growth</b>. One bad share can hurt someone a lot, and one good share can help many people.</p></div></div>' + \
            '<div class="chal"><div class="lab">Calculate</div><p>If each person shares with <b>2</b> people, how many new people see the post in round 5? Draw the first three rounds.</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    if n == 12:
        hist = '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:14px">' + "".join(f'<span style="border:3px solid {c};border-radius:30px;padding:12px 24px;font:600 26px Inter">{t}</span>' for t, c in [("⚽ football", acc), ("⚽ football", acc), ("😂 funny cats", "#4c9f9a"), ("⚽ football", acc), ("⚽ football", acc), ("🎮 games", "#f5b700")]) + "</div>"
        bars = '<div class="bars" style="margin-top:14px">' + "".join(f'<div><span style="width:220px">{w}</span><span class="b" style="width:{max(p,1)*11}px;background:{c}"></span><span>{p} of 6</span></div>' for w, p, c in [("⚽ football", 4, acc), ("😂 cats", 1, "#4c9f9a"), ("🎮 games", 1, "#f5b700"), ("🔬 science", 0, "#ccc"), ("📚 books", 0, "#ccc")]).replace("width:44px","width:{}px") + "</div>"
        bars = '<div class="bars" style="margin-top:14px">' + "".join(f'<div><span style="width:220px">{w}</span><span class="b" style="width:{p*150+8}px;background:{c}"></span><span>{p} of 6</span></div>' for w, p, c in [("⚽ football", 4, acc), ("😂 cats", 1, "#4c9f9a"), ("🎮 games", 1, "#f5b700"), ("🔬 science", 0, "#ccc"), ("📚 books", 0, "#ccc")]) + "</div>"
        return head("INSIDE THE MACHINE", "Building a bubble", "Ana watched six videos. The algorithm counts the topics and shows her more of the same.") + \
            '<div class="lab" style="margin-top:34px">Ana\'s last six videos</div>' + hist + '<div class="lab" style="margin-top:34px">What the algorithm shows her next</div>' + bars + \
            '<p class="intro" style="margin-top:14px">Science and books get nothing: Ana will not see them unless she searches. Her bubble gets smaller every day.</p>' + \
            '<div class="box" style="border-color:var(--acc);margin-top:34px"><div class="tag" style="background:var(--acc)">A REAL CASE · 2018</div><p>A big technology company tested an algorithm to choose people for jobs. It learned from people hired in the past, and most of them were men. So the algorithm started to give fewer points to women. The company stopped using it. <b>Unfair data made an unfair machine.</b></p></div>' + \
            '<div class="chal"><div class="lab">Fix the data</div><p>How could the company make a fairer algorithm? Write two ideas.</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    if n == 13:
        rows = [("123456", "6 numbers", "instantly"), ("sunflower", "a word from the dictionary", "less than 1 second"), ("x7#Kp2!qLm", "10 random mixed characters", "about 170 years"), ("blue-tiger-rain-book-7", "passphrase, 22 characters", "more than a trillion years")]
        tb = '<table class="calc"><tr><th>PASSWORD</th><th>WHAT IT HAS</th><th>TIME TO GUESS *</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
        wheel = '<div style="display:grid;grid-template-columns:repeat(13,1fr);gap:4px;margin-top:14px">' + "".join(f'<div style="text-align:center;border:2px solid #d9d4c5;border-radius:8px;padding:6px 0;font:700 22px Space Mono">{a}<br><span style="color:{acc}">{alpha[(i+3)%26]}</span></div>' for i, a in enumerate(alpha)) + "</div>"
        return head("INSIDE THE MACHINE", "How hackers guess passwords", "Computers can try billions of passwords per second. This is called a <b>brute-force attack</b>. Look how length changes everything.") + tb + \
            '<div style="font:400 18px Space Mono;color:#6b6658;margin-top:10px">* Approximate times for a computer that tries 10 billion passwords per second. Names and dates of birth are guessed even faster!</div>' + \
            '<div class="lab" style="margin-top:40px">Decode the Caesar cipher (shift 3)</div>' + wheel + \
            '<div class="intro" style="margin-top:20px">Top row: normal letter. Bottom row: secret letter. Decode this message:</div><div style="font:700 44px Space Mono;letter-spacing:.12em;margin-top:12px;color:' + acc + '">SURWHFW BRXU GDWD</div><div class="lines" style="margin:14px 0 0;height:62px;flex:none"></div>' + \
            '<div class="chal"><div class="lab">Your turn</div><p>Write a secret message for your partner with the Caesar cipher. Then swap and decode!</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    return ""

HOWTO = {3, 4, 5, 6}
INSIDE = {7, 8, 9, 10, 11, 12, 13}


CURIO = {
 1: dict(nums=[("27 tonnes","ENIAC weighed as much as 5 elephants."),("5 billion","people use the internet today."),("1964","The first computer mouse was made of wood!"),("2 trillion","photos are taken every year in the world.")],
   myth=[("Closing a tab in Chrome deletes your file in Drive.","MYTH. Drive saves your file in the cloud."),("The QWERTY order was made for typewriters.","FACT. We still use it 150 years later."),("Email is older than the World Wide Web.","FACT. Email: 1971. The web: 1991.")],
   weird=[("☕","The first webcam (1991) watched a coffee pot, so scientists at Cambridge could see if there was coffee before they walked to the kitchen."),("🔤","A <b>byte</b> is spelled with a Y so that people don't confuse it with a <b>bit</b>."),("🐭","The inventor of the mouse, Douglas Engelbart, called it a mouse because the cable looked like a tail.")],
   puz=("Talk like a computer","Computers count with only 0 and 1. Each bulb has a value. A lit bulb (1) counts, an off bulb (0) doesn't.","bin"),
   joke=('Why was the computer cold?','Because it left its Windows open! 🪟')),
 2: dict(nums=[("86 billion","neurons in your brain."),("200 million","chess positions per second for Deep Blue (1997)."),("75%","of the people at Bletchley Park were women."),("100 trillion","digits of π calculated by a computer in 2022.")],
   myth=[("AI understands what it says.","MYTH. It finds patterns in data."),("The first computer bug was a real insect.","FACT. A moth, in 1947!"),("A robot can learn without any data.","MYTH. Machines learn from examples.")],
   weird=[("🤖","The word <b>robot</b> comes from the Czech word <i>robota</i>, which means forced work. It first appeared in a play in 1920."),("✒️","Ada Lovelace, the first programmer, was the daughter of the famous poet Lord Byron."),("⚫","In 2016, the program AlphaGo beat a world champion of Go, a game with more possible positions than atoms in the universe.")],
   puz=("The magic algorithm","Follow the steps with any number. Try it three times with different numbers. What happens? Why?","magic"),
   joke=('Why did the robot go on holiday?','It needed to recharge its batteries! 🔋')),
 3: dict(nums=[("500 hours","of video are uploaded to YouTube every minute."),("19 seconds","is the length of the first YouTube video, Me at the zoo (2005)."),("3 hours +","Brazilians spend on social media every day, on average."),("50 million+","likes for a photo of an egg on Instagram (2019)!")],
   myth=[("If a post has many likes, it is true.","MYTH. Likes show attention, not truth."),("When you delete a post, all copies disappear.","MYTH. Screenshots and shares stay."),("A photo can tell an app where it was taken.","FACT. Photos can carry location data.")],
   weird=[("#️⃣","The hashtag was suggested on Twitter in 2007 by Chris Messina. The company first said it was \"for nerds\"!"),("🥚","A simple photo of an egg was posted only to beat a world record for likes. It worked."),("⏱️","Many apps use a feed with no end, called <b>infinite scroll</b>. Its inventor later said he was sorry for creating it.")],
   puz=("Spot the fake!","This post has five clues that show it may be fake. Circle them and write each clue below.","fake"),
   joke=('Why did the phone wear glasses?','Because it lost all its contacts! 👓')),
}

def curio(u, acc):
    C = CURIO[u]
    cols = ["#f5b700", "#ff7eb6", "#4fd1c5", "#ffffff"]
    nums = "".join(f'<div style="background:{c};color:#1f1d4d;border-radius:26px;padding:28px 26px;transform:rotate({r}deg)"><div style="font:800 56px/1 Inter;letter-spacing:-.02em">{a}</div><div style="font:600 23px/1.35 Inter;margin-top:12px">{b}</div></div>' for (a, b), c, r in zip(C["nums"], cols, [-2, 1.5, -1, 2]))
    myth = "".join(f'<div style="display:flex;gap:20px;align-items:center;background:rgba(255,255,255,.08);border-radius:20px;padding:28px 26px;margin-top:18px"><span style="font:400 30px/1.35 Inter;flex:1">{q}</span><span style="display:flex;gap:10px"><b style="border:3px solid #4fd1c5;border-radius:12px;padding:6px 14px;font:700 18px Space Mono">FACT</b><b style="border:3px solid #ff7eb6;border-radius:12px;padding:6px 14px;font:700 18px Space Mono">MYTH</b></span></div>' for q, a in C["myth"])
    ans = " · ".join(f"{k+1}. {a}" for k, (q, a) in enumerate(C["myth"]))
    weird = "".join(f'<div style="display:flex;gap:24px;align-items:flex-start;margin-top:30px"><span style="font-size:72px;line-height:1">{e}</span><p style="font:400 29px/1.45 Inter;margin:0">{t}</p></div>' for e, t in C["weird"])
    pt, pd, kind = C["puz"]
    if kind == "bin":
        bulbs = "".join(f'<div style="text-align:center"><div style="width:96px;height:96px;border-radius:50%;background:{"#f5b700" if on else "#3a3870"};box-shadow:{"0 0 40px #f5b700" if on else "none"};margin:0 auto"></div><div style="font:800 34px Inter;margin-top:10px">{v}</div><div style="font:700 26px Space Mono;color:#4fd1c5">{1 if on else 0}</div></div>' for v, on in [(8, 0), (4, 1), (2, 0), (1, 1)])
        puzzle = f'<div style="display:flex;gap:40px;align-items:center;margin-top:20px"><div style="display:flex;gap:30px">{bulbs}</div><div style="flex:1;font:400 25px/1.5 Inter">0101 = 4 + 1 = <b style="color:#f5b700">5</b>.<br>Now write <b>3</b>, <b>9</b> and <b>12</b> in binary. Which is the biggest number you can make with 4 bulbs?</div></div>'
    elif kind == "magic":
        st = ["Think of a number.", "Double it.", "Add 10.", "Divide by 2.", "Subtract the number you started with.", "Your answer is... 5!"]
        puzzle = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:20px">' + "".join(f'<div style="background:rgba(255,255,255,.1);border-radius:18px;padding:18px 20px;font:600 24px/1.35 Inter"><b style="color:#f5b700;font:800 30px Inter">{k+1}</b><br>{x}</div>' for k, x in enumerate(st)) + "</div>"
    else:
        puzzle = '<div style="display:flex;gap:30px;margin-top:20px;align-items:flex-start"><div style="width:560px;background:#fff;color:#16161a;border-radius:20px;padding:22px 24px;transform:rotate(-1.5deg)"><div style="display:flex;gap:12px;align-items:center"><span style="width:50px;height:50px;border-radius:50%;background:#ccc"></span><div><b style="font:700 21px Inter">NewsTruth247</b><div style="font:400 16px Inter;color:#777">Posted 3 years ago</div></div></div><div style="font:800 26px/1.3 Inter;margin-top:14px">SCIENTISTS SHOCKED!!! Eating chocolate makes you 5 cm taller in ONE week 😱😱</div><div style="font:400 19px Inter;margin-top:10px;color:#333">They don\'t want you to know this. SHARE BEFORE THEY DELETE IT!!!</div><div style="font:400 18px Inter;color:#1a73e8;margin-top:10px">www.n3ws-truth-24.xyz/choc</div><div style="font:400 17px Inter;color:#777;margin-top:10px">❤ 12K · 🔁 30K</div></div><div style="flex:1;font:400 24px/2.2 Inter">1. ____________________<br>2. ____________________<br>3. ____________________<br>4. ____________________<br>5. ____________________</div></div>'
    return f'''<div style="position:absolute;inset:0;background:#1f1d4d;color:#fff;padding:90px 82px 60px;display:flex;flex-direction:column">
<div style="display:flex;justify-content:space-between;align-items:center;font:700 22px Space Mono;letter-spacing:.15em;color:#4fd1c5"><span>CURIOSITY CORNER</span><span style="background:{acc};color:#fff;border-radius:20px;padding:8px 20px">UNIT {u}</span></div>
<div style="font:800 96px/1 Inter;letter-spacing:-.03em;margin-top:24px">Wow! <span style="color:#f5b700">Did you</span><br>know that...</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:22px;margin-top:44px">{nums}</div>
<div style="display:flex;gap:44px;margin-top:60px"><div style="flex:1.1"><div style="font:700 22px Space Mono;letter-spacing:.15em;color:#ff7eb6">MYTH OR FACT?</div>{myth}<div style="margin-top:22px;background:#2c2a66;border-radius:16px;padding:16px 22px;transform:rotate(180deg);font:400 21px/1.45 Inter;color:#c9c7f0"><b style="font:700 18px Space Mono;color:#ff7eb6">ANSWERS (no peeking!)</b><br>{ans}</div></div>
<div style="flex:1"><div style="font:700 22px Space Mono;letter-spacing:.15em;color:#f5b700">WEIRD BUT TRUE</div>{weird}</div></div>
<div style="margin-top:auto;display:flex;gap:26px;align-items:center;background:#f5b700;color:#1f1d4d;border-radius:28px;padding:26px 34px;transform:rotate(-1deg)"><span style="font-size:80px;line-height:1">😂</span><div><div style="font:700 20px Space Mono;letter-spacing:.15em">TECH JOKE</div><div style="font:700 31px/1.35 Inter;margin-top:6px">{C["joke"][0]}</div><div style="font:400 27px/1.35 Inter;margin-top:4px">{C["joke"][1]}</div></div></div>
<div style="margin-top:40px;border:4px dashed #4fd1c5;border-radius:28px;padding:30px 34px"><div style="font:700 22px Space Mono;letter-spacing:.15em;color:#4fd1c5">PUZZLE · {pt.upper()}</div><p style="font:400 26px/1.45 Inter;margin-top:10px">{pd}</p>{puzzle}</div>
<div style="display:flex;justify-content:space-between;margin-top:30px;font:400 21px Space Mono;color:#9a98c9"><span>THE EXPLORER</span><span>{{PN}}</span></div></div>'''

# ---------- EXPLORER NEWS (end-of-unit report page) ----------
import json as _json, os as _os
_CR = _json.load(open(_os.path.join(_os.path.dirname(__file__), "img", "credits.json")))
def _src(k):
    for ext in ("jpg", "svg"):
        if _os.path.exists(_os.path.join(_os.path.dirname(__file__), "img", f"{k}.{ext}")):
            return f"img/{k}.{ext}"
    return ""

NEWS = {
 1: dict(
  lead=("eniac", "1946 · USA", "From a whole room to your pocket",
        "In 1946, the ENIAC computer was switched on in Philadelphia. It weighed about 27 tonnes and filled a big room. It did around 5,000 additions per second, and people called it a \"giant brain\".",
        "Today, a normal smartphone does billions of operations per second. It is millions of times faster than ENIAC, and it fits in your hand. Scientists call this fast growth <b>Moore's Law</b>: for many years, the number of parts inside a chip doubled about every two years.",
        "Source: Computer History Museum; Penn Engineering."),
  side=[("at", "1971 · USA", "Why email uses @",
         "Engineer Ray Tomlinson sent the first email between two computers on ARPANET. He chose the <b>@</b> symbol to separate the person's name from the computer's name. We still use his idea today.",
         "Source: Smithsonian Magazine.", "Every email address in the world still follows this idea."),
        ("datacenter", "2006 · USA", "Writing together in the cloud",
         "Google launched Docs in 2006. For the first time, many people could write in the same file, at the same time, from different places. Your files live in big buildings called data centres.",
         "Source: Google.", "You use this every week in our lessons with Google Workspace.")],
  nums=[("1946", "ENIAC is switched on"), ("1971", "first email"), ("2006", "Google Docs")]),
 2: dict(
  lead=("deepblue", "1997 · USA", "A computer beats the world chess champion",
        "In May 1997, the IBM computer Deep Blue won a chess match against the world champion, Garry Kasparov. The computer checked about 200 million positions every second.",
        "But Deep Blue could not learn. People wrote all its rules. Modern AI is different: it learns patterns from millions of examples. That is why scientists say AI has changed from <b>following rules</b> to <b>learning from data</b>.",
        "Source: IBM; Computer History Museum."),
  side=[("turing", "1950 · UK", "The question that started it all",
         "Alan Turing wrote an article that asked: \"Can machines think?\". He suggested a game to test it, now called the Turing Test. You played it in Lesson 7!",
         "Source: Turing, A. (1950), Mind journal.", "75 years later, we still ask his question about AI chatbots."),
        ("neuron", "2024 · Sweden", "A Nobel Prize for AI science",
         "Demis Hassabis and John Jumper won the Nobel Prize in Chemistry for AlphaFold, an AI that predicts the shape of proteins. This helps scientists study diseases and create new medicines.",
         "Source: The Nobel Prize (nobelprize.org).", "AI can help science, but scientists still check every result.")],
  nums=[("1950", "Turing's question"), ("1997", "Deep Blue wins"), ("2024", "Nobel for AlphaFold")]),
 3: dict(
  lead=("tbl", "1991 · Switzerland", "The web was born to share science",
        "Tim Berners-Lee worked at CERN, a science laboratory. In 1991 he put the first website online, so scientists could share their work. In 1993, CERN made the web free for everyone.",
        "From those first pages came blogs, videos and social media. Today, more than 5 billion people use the internet. The web was made to share knowledge, and each of us decides how to use it.",
        "Source: CERN (home.cern)."),
  side=[("camera", "2018 · Brazil", "A law to protect your data",
         "Brazil created the <b>LGPD</b> (Law 13.709, 14 Aug 2018). It says companies must explain what data they collect and why. You have the right to ask to see and delete your data.",
         "Source: Planalto, Lei 13.709/2018.", "Your data has value. The law says it belongs to you."),
        ("worldmap", "2025 · Brazil", "New rules for kids online",
         "Brazil approved the <b>ECA Digital</b> (Law 15.211, 17 Sept 2025). It started on 17 March 2026. Accounts of children and teens must start with the <b>safest privacy settings</b>. For adult content, saying \"I am 18\" is not enough: apps must check age. Apps must also give parents easy tools.",
         "Source: Planalto, Lei 15.211/2025; Agência Senado.", "These laws were made for people your age.")],
  band=[("NOV 2022", "ChatGPT is launched. It reaches about <b>100 million users in two months</b>. TikTok took 9 months.", "Reuters, Feb 2023"),
        ("FEB 2024", "Brazil's election court bans <b>deepfakes</b> in campaigns. Posts made with AI must say so.", "TSE, Res. 23.732/2024"),
        ("JAN 2025", "Law 15.100 limits <b>phones in schools</b>, also at break time. Teachers can allow them for lessons.", "Planalto, Lei 15.100/2025"),
        ("MAR 2026", "The <b>ECA Digital</b> starts. Social media must protect users under 18.", "Agência Senado, Mar 2026")],
  nums=[("1991", "first website"), ("2018", "LGPD"), ("2025", "ECA Digital")]),
}

def news(u, acc):
    N = NEWS[u]; G = "#1f5c45"
    k, tag, h, p1, p2, s = N["lead"]
    def fig(k, h):
        return f'<div style="position:relative;height:{h}px;border-radius:22px;overflow:hidden;background:#fff"><img src="{_src(k)}" style="width:100%;height:100%;object-fit:{"contain" if _src(k).endswith("svg") else "cover"}"><span style="position:absolute;right:10px;bottom:8px;background:rgba(0,0,0,.55);color:#fff;font:400 14px Inter;padding:3px 8px;border-radius:6px">{_CR.get(k, "Wikimedia Commons")}</span></div>'
    sides = "".join(f'''<div style="flex:1;background:#fff;border-radius:26px;padding:26px;display:flex;flex-direction:column">{fig(k2, 380)}
<div style="font:700 18px Space Mono;letter-spacing:.12em;color:{acc};margin-top:20px">{t2}</div>
<div style="font:800 38px/1.15 Inter;color:{G};margin-top:8px">{h2}</div>
<p style="font:400 27px/1.5 Inter;color:#22302a;margin:14px 0 0">{b2}</p>
<div style="margin-top:18px;background:#eaf6ee;border-left:6px solid {acc};border-radius:10px;padding:14px 18px;font:600 24px/1.4 Inter;color:#1f5c45"><span style="font:700 16px Space Mono;letter-spacing:.12em;display:block;color:#6b7f75">WHY IT MATTERS</span>{w2}</div>
<div style="margin-top:auto;padding-top:14px;font:400 16px Space Mono;color:#6b7f75">{s2}</div></div>''' for k2, t2, h2, b2, s2, w2 in N["side"])
    nums = "".join(f'<div style="flex:1;text-align:center"><div style="font:800 54px Inter;color:{G}">{a}</div><div style="font:600 21px Inter;color:#3c5a4c">{b}</div></div>' for a, b in N["nums"])
    if "band" in N:
        cells = "".join(f'<div style="flex:1;background:rgba(255,255,255,.1);border-radius:18px;padding:18px 20px"><div style="font:800 30px Inter;color:#fff">{d}</div><div style="font:400 22px/1.4 Inter;color:#e6f5ec;margin-top:8px">{t}</div><div style="font:400 14px Space Mono;color:#bfe6cf;margin-top:10px">{sr}</div></div>' for d, t, sr in N["band"])
        band = f'<div style="background:{G};color:#fff;border-radius:26px;padding:22px 26px;margin-top:30px"><div style="font:700 19px Space Mono;letter-spacing:.12em;color:#bfe6cf">AI MEETS SOCIAL MEDIA · 2020 TO NOW</div><div style="display:flex;gap:16px;margin-top:14px">{cells}</div></div>'
    else:
        band = f'<div style="display:flex;align-items:center;gap:20px;background:{G};color:#fff;border-radius:26px;padding:22px 30px;margin-top:30px"><div style="font:700 19px Space Mono;letter-spacing:.12em;width:170px;color:#bfe6cf">TIMELINE</div>{nums.replace(f"color:{G}", "color:#fff").replace("color:#3c5a4c", "color:#bfe6cf")}</div>'
    return f'''<div style="position:absolute;inset:0;background:#dcefe2;color:#16161a;padding:80px 82px 60px;display:flex;flex-direction:column">
<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:4px solid {G};padding-bottom:16px">
<div><div style="font:700 20px Space Mono;letter-spacing:.2em;color:{G}">REAL STORIES · REAL SCIENCE</div><div style="font:800 84px/1 Inter;letter-spacing:-.03em;color:{G};margin-top:8px">Explorer News</div></div>
<span style="background:{acc};color:#fff;border-radius:20px;padding:8px 20px;font:700 20px Space Mono;letter-spacing:.1em">UNIT {u}</span></div>
<div style="display:flex;gap:40px;margin-top:40px">
<div style="flex:1.05">{fig(k, 560)}</div>
<div style="flex:1"><div style="font:700 19px Space Mono;letter-spacing:.12em;color:{acc}">{tag}</div>
<div style="font:800 52px/1.08 Inter;letter-spacing:-.02em;color:{G};margin-top:10px">{h}</div>
<p style="font:400 27px/1.5 Inter;margin:18px 0 0">{p1}</p><p style="font:400 27px/1.5 Inter;margin:14px 0 0">{p2}</p>
<div style="font:400 16px Space Mono;color:#6b7f75;margin-top:14px">{s}</div></div></div>
<div style="display:flex;gap:30px;margin-top:40px;flex:1">{sides}</div>
{band}
<div style="display:flex;justify-content:space-between;margin-top:24px;font:400 21px Space Mono;color:#3c5a4c"><span>THE EXPLORER</span><span>{{PN}}</span></div></div>'''
