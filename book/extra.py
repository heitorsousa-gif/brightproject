# Páginas extras: HOW-TO (prints desenhados do Google Workspace) e INSIDE THE MACHINE (exemplos visuais)

CSS = r"""
.win *{position:relative}
.win{border:3px solid #d9d4c5;border-radius:18px;overflow:hidden;background:#fff;box-shadow:0 12px 30px rgba(0,0,0,.08);position:relative;font-family:Inter}
.win .bar{background:#eef0f3;padding:12px 18px;display:flex;align-items:center;gap:12px}
.win .dots{display:flex;gap:8px}.win .dots i{width:14px;height:14px;border-radius:50%;background:#d0d3d8;display:block}
.win .addr{flex:1;background:#fff;border-radius:20px;padding:8px 20px;font:400 19px Inter;color:#444;display:flex;gap:10px;align-items:center}
.win .app{display:flex;min-height:200px}
.co{position:absolute;width:50px;height:50px;border-radius:50%;background:#e07a5f;color:#fff;font:800 24px Inter;display:flex;align-items:center;justify-content:center;border:4px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.25);z-index:5}
.win .co{border-radius:50%!important;padding:0!important;width:50px;height:50px}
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
.tool span{padding:4px 10px;border-radius:6px}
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

def howto(n):
    if n == 3:
        drive = f'''<div class="app" style="height:640px">
<div class="gside" style="width:300px;padding:20px 0;border-right:1px solid #eee"><div style="padding:6px 22px 18px"><span class="gbtn">{m(1)}＋ New</span></div><div class="on">My Drive</div><div>Shared with me</div><div>Recent</div><div>Starred</div><div>Trash</div><div style="color:#666;font-size:17px;margin-top:20px">15 GB storage</div></div>
<div style="flex:1;padding:24px 30px"><div style="font:400 30px Inter;margin-bottom:22px">My Drive</div><div style="font:600 17px Inter;color:#666;margin-bottom:12px">Folders</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px"><div class="folder" style="border-color:#1a73e8;background:#e8f0fe">{m(3)}DIGITAL LITERACY G6</div><div class="folder">English</div><div class="folder">Science</div><div class="folder">Maths</div></div>
<div style="font:600 17px Inter;color:#666;margin:26px 0 12px">Files</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:16px"><div class="folder" style="background:#fff">About Me – Ana</div><div class="folder" style="background:#fff">Class Survey</div></div></div>
<div class="menu" style="top:140px;left:36px;width:300px"><div class="hl">{m(2,0,-34)}📁 New folder</div><div>⬆ File upload</div><div>⬆ Folder upload</div><div style="border-top:1px solid #eee">Google Docs</div><div>Google Sheets</div><div>Google Slides</div><div>Google Forms</div></div>
<div class="menu" style="top:76px;right:20px;width:380px;padding:18px;display:grid;grid-template-columns:repeat(3,1fr);gap:14px">{m(4,-20,-20)}{"".join(f'<div style="text-align:center;padding:6px;font-size:16px"><div style="width:52px;height:52px;border-radius:14px;background:{c};margin:0 auto 6px;color:#fff;font:800 22px Inter;display:flex;align-items:center;justify-content:center">{a[0]}</div>{a}</div>' for a, c in APPS)}</div>
</div>'''
        body = head("WORKSPACE HOW-TO", "Google Drive, step by step", "Look at the screen. Each number shows a step. Follow them on your computer.") + \
               f'<div style="margin-top:40px;zoom:1.3">{chrome("drive.google.com", drive)}</div>' + \
               steps(["Click <b>+ New</b> in the top left corner.", "Choose <b>New folder</b>. Type the name DIGITAL LITERACY G6 and click Create.", "Double-click the folder to open it. Save all your Digital Literacy files here.", "Click the <b>nine dots</b> to open other Google apps, like Docs or Gmail.", "To share a file: right-click it → <b>Share</b> → type your teacher's email.", "Delete by mistake? Open <b>Trash</b> and click Restore."]) + \
               '<div class="box" style="border-color:#4285f4;margin-top:auto"><div class="tag" style="background:#4285f4">TIP</div><p>Give your files clear names: <b>Lesson 5 – About Me – Ana 6A</b>. A good name helps you and your teacher find the file fast.</p></div>'
        return body
    if n == 4:
        g = f'''<div class="app" style="height:760px">
<div class="gside" style="width:280px;padding:20px 0;border-right:1px solid #eee"><div style="padding:6px 22px 18px"><span class="gbtn" style="background:#c2e7ff">{m(1)}✎ Compose</span></div><div class="on">Inbox <b style="float:right">3</b></div><div>Starred</div><div>Sent</div><div>Drafts</div><div>Spam</div></div>
<div style="flex:1">{"".join(f'<div style="display:flex;gap:20px;padding:16px 24px;border-bottom:1px solid #eee;font:{w} 19px Inter"><span style="width:200px">{a}</span><span style="flex:1">{b}</span><span>{c}</span></div>' for a, b, c, w in [("Classroom", "New material: Lesson 4", "9:15", 700), ("Prof. Heitor", "Welcome to Digital Literacy!", "Mon", 700), ("Brightbee School", "School calendar 2027", "Feb 3", 400), ("Carla (6A)", "Our class survey", "Feb 1", 400)])}</div>
<div style="position:absolute;right:30px;bottom:24px;width:660px;border-radius:12px 12px 0 0;box-shadow:0 8px 30px rgba(0,0,0,.25);background:#fff;font:400 20px Inter;overflow:hidden">
<div style="background:#f2f6fc;padding:12px 18px;font-weight:600;display:flex;justify-content:space-between"><span>New Message</span><span>_ ⤢ ✕</span></div>
<div style="padding:12px 18px;border-bottom:1px solid #eee">{m(2,4,-6)}<span style="color:#666;margin-left:40px">To</span>&nbsp; prof.heitor@school.com</div>
<div style="padding:12px 18px 12px 58px;border-bottom:1px solid #eee">{m(3,4,-6)}Question about Lesson 4</div>
<div style="padding:16px 18px 16px 58px;line-height:1.5;height:190px">{m(4,10,-6)}Dear Professor Heitor,<br>I am writing to ask a question about...<br><br>Best regards,<br>Ana Souza · 6A</div>
<div style="padding:12px 18px;display:flex;gap:16px;align-items:center"><span style="background:#0b57d0;color:#fff;border-radius:20px;padding:9px 28px;font-weight:600">{m(6,-30,-20)}Send</span><span>A</span><span style="font-size:24px">{m(5,-34,-10)}📎</span><span>🔗</span><span>😊</span></div></div>
</div>'''
        return head("WORKSPACE HOW-TO", "Gmail, step by step", "Follow the numbers to write and send your first email.") + \
               f'<div style="margin-top:40px;zoom:1.3">{chrome("mail.google.com", g)}</div>' + \
               steps(["Click <b>Compose</b>. A new window opens.", "<b>To:</b> type the email address. Check every letter!", "<b>Subject:</b> write a short title.", "Write the greeting, the message, the closing and your name.", "Click the <b>paper clip</b> to attach a file from your computer or Drive.", "Read everything again, then click <b>Send</b>."]) + \
               '<div class="box" style="border-color:#4285f4;margin-top:auto"><div class="tag" style="background:#4285f4">TIP</div><p>Made a mistake? Click <b>Undo</b> in the black box at the bottom of the screen. You have a few seconds!</p></div>'
    if n == 5:
        d = f'''<div style="padding:12px 24px;display:flex;align-items:center;gap:16px;border-bottom:1px solid #eee"><span style="width:40px;height:52px;background:#4285f4;border-radius:5px"></span><div><div style="font:400 24px Inter;border:2px solid #1a73e8;padding:2px 8px;border-radius:4px">{m(1,-26,-30)}About Me – Ana</div><div style="font:400 17px Inter;color:#444;margin-top:6px;word-spacing:14px">File Edit View Insert Format Tools Extensions Help</div></div><span style="margin-left:auto;background:#c2e7ff;border-radius:22px;padding:12px 28px;font:600 20px Inter">{m(5,-26,-26)}🔒 Share</span></div>
<div style="padding:10px 24px"><div class="tool"><span>↶ ↷</span><span>🖨</span><span>100%</span>|<span style="border:2px solid #1a73e8">{m(2,-46,-10)}Title ▾</span>|<span>Inter ▾</span>|<span>− 26 +</span>|<span>{m(3,-46,-10)}<b>B</b></span><span><i>I</i></span><span><u>U</u></span><span style="color:#d93025">A</span>|<span>🔗</span><span style="border:2px solid #1a73e8">{m(4,-46,-10)}🖼</span>|<span>≡ ≡ ≡</span></div></div>
<div style="background:#f8f9fa;padding:10px 0 30px"><div class="docpage"><div style="font:400 40px Inter">About Me</div><div style="font:400 24px Inter;color:#666;margin:10px 0 20px">Ana Souza · Grade 6A</div><div style="font:700 24px Inter;margin-bottom:8px">My family</div><div style="font:400 19px/1.6 Inter;color:#333">I live in Teresina with my parents and my brother. We love <b>football</b> and music...</div><div style="display:flex;gap:20px;margin-top:20px"><div style="width:160px;height:110px;background:#e6f2f1;border-radius:6px;display:flex;align-items:center;justify-content:center;font:400 40px Inter">🖼</div><div style="flex:1;font:400 19px/1.6 Inter;color:#333"><b style="font-size:24px">My hobbies</b><br>I like drawing and playing video games with my friends...</div></div></div></div>
'''
        return head("WORKSPACE HOW-TO", "Google Docs, step by step", "This is the Docs screen. Find each tool with the numbers.") + \
               f'<div style="margin-top:40px;zoom:1.45">{chrome("docs.google.com", d)}</div>' + \
               steps(["Click the name to <b>rename</b> your document.", "<b>Styles</b>: choose Title, Heading 1 or Normal text.", "<b>B</b> bold · <i>I</i> italic · <u>U</u> underline (Ctrl + B, I, U).", "<b>Insert → Image</b> to add a picture.", "<b>Share</b>: type your teacher's email and choose Editor or Viewer.", "Docs saves alone. Check the cloud icon: <i>Saved to Drive</i>."]) + \
               '<div class="box" style="border-color:#4285f4;margin-top:auto"><div class="tag" style="background:#4285f4">TIP</div><p>Use <b>Format → Paragraph styles</b> for titles and headings. Docs then creates an outline on the left, like a contents page!</p></div>'
    if n == 6:
        f_ = f'''<div style="background:#f0ebf8;padding:20px 30px;display:flex;flex-direction:column;gap:16px">
<div style="display:flex;justify-content:space-between;font:600 20px Inter"><span style="color:#7248b9">Questions &nbsp; <span style="color:#555;font-weight:400">{m(4,-34,60)}Responses (24)</span></span><span style="background:#7248b9;color:#fff;border-radius:6px;padding:8px 22px">{m(5,-20,-40)}Send</span></div>
<div style="background:#fff;border-radius:10px;border-top:10px solid #7248b9;padding:20px 26px"><div style="font:400 30px Inter">Our Class Survey</div><div style="font:400 18px Inter;color:#666">6A · Digital Literacy</div></div>
<div style="background:#fff;border-radius:10px;border-left:6px solid #4285f4;padding:20px 26px;display:flex;gap:30px"><div style="flex:1"><div style="font:400 22px Inter;background:#f1f3f4;padding:12px">{m(2,-30,-40)}What is your favourite sport?</div><div style="font:400 20px/2 Inter;margin-top:10px">○ Football<br>○ Volleyball<br>○ Swimming<br>○ Add option</div></div><div><span style="border:1px solid #ccc;border-radius:6px;padding:10px 18px;font:400 19px Inter">{m(1,-34,-20)}◉ Multiple choice ▾</span></div><div style="font:400 40px Inter;color:#666">{m(3,-30,10)}⊕</div></div></div>
'''
        sh = '<div style="display:flex;gap:24px;padding:20px"><table style="border-collapse:collapse">' + \
             "".join(f'<tr>{"".join(f"<td class=cell style=width:{w}px;{bg}>{x}</td>" for x, w, bg in r)}</tr>' for r in [[("", 50, "background:#f1f3f4"), ("A", 220, "background:#f1f3f4"), ("B", 120, "background:#f1f3f4")], [("1", 50, "background:#f1f3f4"), ("<b>Sport</b>", 220, ""), ("<b>Votes</b>", 120, "")], [("2", 50, "background:#f1f3f4"), ("Football", 220, ""), ("12", 120, "")], [("3", 50, "background:#f1f3f4"), ("Volleyball", 220, ""), ("7", 120, "")], [("4", 50, "background:#f1f3f4"), ("Swimming", 220, ""), ("5", 120, "")]]) + \
             '</table><div style="flex:1">' + m(6,-10,-10) + '<svg viewBox="0 0 520 260" style="width:100%;height:260px"><text x="10" y="26" font-family="Inter" font-weight="700" font-size="22">Favourite sports · 6A</text>' + \
             "".join(f'<rect x="{40+k*160}" y="{240-v*15}" width="110" height="{v*15}" fill="{c}" rx="6"/><text x="{95+k*160}" y="{232-v*15}" text-anchor="middle" font-family="Inter" font-size="20" font-weight="700">{v}</text>' for k, (v, c) in enumerate([(12, "#0f9d58"), (7, "#f5b700"), (5, "#e07a5f")])) + '</svg></div></div>'
        return head("WORKSPACE HOW-TO", "Forms and Sheets, step by step", "Create a form, collect answers, and turn them into a chart.") + \
               f'<div style="margin-top:40px;zoom:1.15">{chrome("docs.google.com/forms", f_)}</div><div style="margin-top:24px;zoom:1.15">{chrome("docs.google.com/spreadsheets", sh)}</div>' + \
               steps(["Choose the question type: <b>Multiple choice</b>.", "Write the question and the options.", "Click <b>⊕</b> to add a new question.", "<b>Responses</b> → Link to Sheets: answers go to a spreadsheet.", "Click <b>Send</b> and copy the link for your classmates.", "In Sheets, select the data → <b>Insert → Chart</b>."])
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
        def boxsvg(x, y, w, h, t, shape="r", fill="#fff"):
            if shape == "d":
                return f'<polygon points="{x+w/2},{y} {x+w},{y+h/2} {x+w/2},{y+h} {x},{y+h/2}" fill="#e6f2f1" stroke="#4c9f9a" stroke-width="4"/><text x="{x+w/2}" y="{y+h/2+8}" text-anchor="middle" font-family="Inter" font-size="24" font-weight="700">{t}</text>'
            rx = 40 if shape == "o" else 12
            return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="#16161a" stroke-width="3"/><text x="{x+w/2}" y="{y+h/2+8}" text-anchor="middle" font-family="Inter" font-size="24" font-weight="600">{t}</text>'
        arr = lambda x1, y1, x2, y2: f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#16161a" stroke-width="3" marker-end="url(#ah)"/>'
        svg = f'''<svg viewBox="0 0 1246 640" style="width:100%;margin-top:20px"><defs><marker id="ah" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#16161a"/></marker></defs>
{boxsvg(60,20,260,80,"START","o","#f5b700")}{arr(190,100,190,150)}{boxsvg(40,150,300,90,"Type password")}{arr(190,240,190,290)}
{boxsvg(40,290,300,160,"Correct?","d")}{arr(340,370,500,370)}<text x="420" y="355" font-family="Inter" font-size="22" font-weight="700" fill="#4c9f9a">YES</text>
{boxsvg(500,325,320,90,"Open the account","r","#e6f2f1")}{arr(190,450,190,500)}<text x="205" y="485" font-family="Inter" font-size="22" font-weight="700" fill="#e07a5f">NO</text>
{boxsvg(40,500,300,110,"3 tries?","d")}{arr(340,555,500,555)}<text x="420" y="540" font-family="Inter" font-size="22" font-weight="700" fill="#4c9f9a">YES</text>{boxsvg(500,510,320,90,"Lock for 1 minute","r","#fbe9e3")}
<path d="M40,555 L0,555 L0,195 L36,195" fill="none" stroke="#16161a" stroke-width="3" marker-end="url(#ah)"/><text x="8" y="590" font-family="Inter" font-size="22" font-weight="700" fill="#e07a5f">NO</text>
{arr(820,370,920,370)}{boxsvg(920,325,240,90,"END","o","#f5b700")}</svg>'''
        grid = '<div style="display:grid;grid-template-columns:repeat(5,100px);gap:8px;margin-top:14px">' + "".join(f'<div style="width:100px;height:100px;border-radius:12px;background:{"#16161a" if c=="#" else ("#f5b700" if c=="S" else ("#4c9f9a" if c=="E" else "#faf6ea"))};color:#fff;font:800 26px Inter;display:flex;align-items:center;justify-content:center">{"🤖" if c=="S" else ("★" if c=="E" else "")}</div>' for c in "S..#..#....#.#...#E#....") + '</div>'
        return head("INSIDE THE MACHINE", "An algorithm in action", "Programmers draw algorithms as <b>flowcharts</b>. Follow the arrows: this is how a login works.") + svg + \
            f'''<div style="display:flex;gap:40px;margin-top:20px"><div>{grid}</div><div style="flex:1"><div class="lab">Program the robot</div><p class="intro">The robot 🤖 must reach the star ★. Black squares are walls. Use only: <b>FORWARD</b>, <b>TURN LEFT</b>, <b>TURN RIGHT</b>, <b>REPEAT</b>. The robot starts facing right.</p><div class="lines" style="margin:20px 0 0;height:240px;flex:none"></div></div></div>
<div class="chal"><div class="lab">Debug it!</div><p>This algorithm has a bug: <i>1. Put on your shoes. 2. Put on your socks. 3. Tie the laces.</i> Find it and fix it.</p></div>'''
    if n == 9:
        neu = f'''<svg viewBox="0 0 1246 470" style="width:100%;margin-top:20px">
''' + "".join(f'<line x1="330" y1="{60+k*110}" x2="780" y2="235" stroke="{c}" stroke-width="{3+abs(w)*2}"/><rect x="560" y="{110+k*45+(k>1)*30}" width="76" height="40" rx="8" fill="#fff" stroke="{c}" stroke-width="3"/><text x="598" y="{138+k*45+(k>1)*30}" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="22" fill="{c}">{"+" if w>0 else ""}{w}</text>' for k, (w, c) in enumerate([(2, "#4c9f9a"), (1, "#4c9f9a"), (-3, "#e07a5f"), (1, "#4c9f9a")])) + \
            "".join(f'<rect x="20" y="{30+k*110}" width="310" height="64" rx="32" fill="#e6f2f1" stroke="#4c9f9a" stroke-width="3"/><text x="175" y="{70+k*110}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="24">{t}</text>' for k, t in enumerate(["Pointy ears?", "Whiskers?", "Barks?", "Climbs trees?"])) + \
            '''<circle cx="850" cy="235" r="78" fill="#16161a"/><text x="850" y="228" text-anchor="middle" font-family="Inter" font-weight="800" font-size="26" fill="#fff">NEURON</text><text x="850" y="262" text-anchor="middle" font-family="Space Mono" font-size="20" fill="#f5b700">sum &gt; 1 ?</text>
<line x1="928" y1="235" x2="1010" y2="235" stroke="#16161a" stroke-width="4"/><rect x="1010" y="180" width="220" height="110" rx="20" fill="#f5b700"/><text x="1120" y="225" text-anchor="middle" font-family="Inter" font-weight="800" font-size="26">YES: CAT</text><text x="1120" y="262" text-anchor="middle" font-family="Inter" font-weight="600" font-size="22">NO: not a cat</text>
<text x="20" y="460" font-family="Space Mono" font-size="20" fill="#6b6658">INPUTS (1 = yes, 0 = no)</text><text x="560" y="460" font-family="Space Mono" font-size="20" fill="#6b6658">WEIGHTS</text><text x="790" y="460" font-family="Space Mono" font-size="20" fill="#6b6658">DECISION</text></svg>'''
        rows = [("🐱 Cat", "1", "1", "0", "1", "2+1+0+1 = <b>4</b>", "CAT ✔"), ("🐶 Dog", "0", "1", "1", "0", "0+1−3+0 = <b>−2</b>", "not a cat ✔"), ("🦊 Fox", "1", "1", "0", "0", "2+1+0+0 = <b>3</b>", "CAT ✘")]
        tb = '<table class="calc"><tr><th>ANIMAL</th><th>EARS</th><th>WHISKERS</th><th>BARKS</th><th>CLIMBS</th><th>SUM</th><th>ANSWER</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        return head("INSIDE THE MACHINE", "A neural network, step by step", "An artificial neuron multiplies each input by a <b>weight</b>, adds everything and decides. Let's test one that tries to find cats.") + neu + tb + \
            '<div class="intro" style="margin-top:20px">The neuron got the fox wrong! During <b>training</b>, the computer changes the weights a little after every mistake. Real networks have millions of neurons and weights, and they learn the weights alone from thousands of examples.</div>' + \
            '<div class="chal"><div class="lab">Be the trainer</div><p>Add a new input to help the neuron tell a cat from a fox, for example <i>"Lives in houses?"</i>. What weight would you give it? Test the three animals again.</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    if n == 10:
        rows = [("Funny cat video", "900", "20", "50", "900+40+150 = <b>1,090</b>"), ("Your friend's birthday photo", "60", "25", "2", "60+50+6 = <b>116</b>"), ("Shocking (fake) news", "500", "300", "400", "500+600+1,200 = <b>2,300</b>")]
        tb = '<table class="calc"><tr><th>POST</th><th>LIKES ×1</th><th>COMMENTS ×2</th><th>SHARES ×3</th><th>SCORE</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        feed = '<div style="display:flex;flex-direction:column;gap:14px;width:480px">' + "".join(f'<div style="border:2px solid #d9d4c5;border-radius:16px;padding:26px 20px;display:flex;gap:14px;align-items:center"><span style="font:800 34px Inter;color:{acc}">{k+1}</span><div style="width:70px;height:70px;border-radius:12px;background:#fbe9e3;display:flex;align-items:center;justify-content:center;font-size:34px">{e}</div><span style="font:600 22px Inter">{t}</span></div>' for k, (e, t) in enumerate([("📰", "Shocking news"), ("🐱", "Cat video"), ("🎂", "Birthday photo")])) + "</div>"
        return head("INSIDE THE MACHINE", "How the feed chooses", "Imagine a simple algorithm. It gives points to every post. The post with the most points goes to the top of your feed.") + \
            '<div class="box" style="border-color:var(--acc);margin-top:40px"><div class="tag" style="background:var(--acc)">THE RULE</div><p style="font:700 32px Inter">SCORE = likes × 1 + comments × 2 + shares × 3</p></div>' + tb + \
            f'<div style="display:flex;gap:40px;margin-top:34px;align-items:flex-start">{feed}<div style="flex:1"><div class="lab">Your feed</div><p class="intro">The fake news is first, and your friend\'s birthday is last! Comments and shares count more, and people comment and share more when they are angry or surprised.</p><p class="intro">Real apps use hundreds of signals: how long you watch, who you talk to, what time it is. But the idea is the same: <b>attention = points</b>.</p></div></div>' + \
            '<div class="chal"><div class="lab">Design a fairer rule</div><p>Change the rule so that posts from friends and true news get more points. Write your new formula:</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    if n == 11:
        lv = [1, 3, 9, 27, 81]
        svg = '<svg viewBox="0 0 1246 430" style="width:100%;margin-top:20px">'
        pos = {}
        for L_, cnt in enumerate(lv):
            for i in range(cnt):
                x = 40 + (i + .5) * (1166 / cnt); y = 30 + L_ * 95
                pos[(L_, i)] = (x, y)
                if L_ > 0:
                    px, py = pos[(L_ - 1, i // 3)]
                    svg += f'<line x1="{px:.0f}" y1="{py:.0f}" x2="{x:.0f}" y2="{y:.0f}" stroke="#d9d4c5" stroke-width="2"/>'
        for (L_, i), (x, y) in pos.items():
            r = [22, 18, 14, 10, 6][L_]
            svg += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="{acc if L_ else "#16161a"}"/>'
        svg += "</svg>"
        rows = [(1, "3"), (2, "9"), (3, "27"), (5, "243"), (10, "59,049"), (15, "14,348,907"), (20, "3,486,784,401")]
        tb = '<table class="calc" style="width:520px"><tr><th>ROUND</th><th>NEW PEOPLE</th></tr>' + "".join(f"<tr><td>{a}</td><td>{b}</td></tr>" for a, b in rows) + "</table>"
        return head("INSIDE THE MACHINE", "The maths of going viral", "You post something. Three friends share it. Each of them makes three more people share it... What happens?") + svg + \
            f'<div style="display:flex;gap:40px;margin-top:20px">{tb}<div style="flex:1"><p class="intro">This is <b>exponential growth</b>: each round multiplies by 3. After only 20 rounds, the number is bigger than half the people in the world!</p><p class="intro">In real life, not everybody shares, but posts can still travel very far in a few hours. That is why one bad share can hurt someone so much, and one good share can help.</p></div></div>' + \
            '<div class="chal"><div class="lab">Calculate</div><p>If each person shares with <b>2</b> people, how many new people see the post in round 5? And in round 10? Draw the first three rounds.</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    if n == 12:
        hist = '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:14px">' + "".join(f'<span style="border:2px solid {c};border-radius:30px;padding:10px 22px;font:600 22px Inter">{t}</span>' for t, c in [("⚽ football", acc), ("⚽ football goals", acc), ("😂 funny cats", "#4c9f9a"), ("⚽ football news", acc), ("⚽ football players", acc), ("🎮 video game", "#f5b700")]) + "</div>"
        bars = '<div class="bars" style="margin-top:14px">' + "".join(f'<div><span style="width:200px">{w}</span><span class="b" style="width:{p*12}px;background:{c}"></span><span>{p}%</span></div>' for w, p, c in [("⚽ football", 67, acc), ("😂 cats", 17, "#4c9f9a"), ("🎮 games", 16, "#f5b700"), ("🔬 science", 0, "#ccc"), ("📚 books", 0, "#ccc")]) + "</div>"
        rows = [("Old data (10 years)", "Most people hired were men", "The algorithm learns: men = good"), ("New CV with \"women's football team\"", "Algorithm gives fewer points", "Unfair decision!")]
        tb = '<table class="calc"><tr><th>STEP</th><th>WHAT HAPPENED</th><th>RESULT</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        return head("INSIDE THE MACHINE", "Building a bubble", "Ana watched six videos. The algorithm counts the topics and recommends more of the same.") + \
            '<div class="lab" style="margin-top:30px">Ana\'s history</div>' + hist + '<div class="lab" style="margin-top:30px">What the algorithm recommends next</div>' + bars + \
            '<p class="intro" style="margin-top:14px">Science and books get 0%: Ana will never see them unless she searches. Her bubble gets smaller every day.</p>' + \
            '<div class="box" style="border-color:var(--acc);margin-top:30px"><div class="tag" style="background:var(--acc)">A REAL CASE · 2018</div><p>A big technology company tested an algorithm to choose job candidates. It learned from the CVs of people hired in the past ten years, and most of them were men. The algorithm started to give fewer points to CVs with the word <i>women\'s</i>. The company stopped using it.</p></div>' + tb + \
            '<div class="chal"><div class="lab">Fix the data</div><p>How could the company train a fairer algorithm? Write two ideas.</p><div class="lines" style="margin:14px 0 0;height:120px;flex:none"></div></div>'
    if n == 13:
        rows = [("123456", "6 numbers", "instantly"), ("ana2014", "7 letters and numbers", "about 8 seconds"), ("sunflower", "a word from the dictionary", "less than 1 second"), ("x7#Kp2!qLm", "10 random mixed characters", "about 170 years"), ("blue-tiger-rain-book-7", "passphrase, 22 characters", "more than a trillion years")]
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
