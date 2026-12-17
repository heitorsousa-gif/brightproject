# G7 · páginas extras: WORKSPACE HOW-TO (2, 4, 13) e INSIDE THE MACHINE (3, 5, 6, 14)
from extra import m, chrome, steps, head, real_print
import math

HOWTO = {2, 4, 13}
INSIDE = {3, 5, 6, 14}

BLUE = "#4285f4"

def tip(t, label="TIP"):
    return f'<div class="box" style="border-color:{BLUE};margin-top:auto"><div class="tag" style="background:{BLUE}">{label}</div><p>{t}</p></div>'

def howto(n):
    if n == 2:
        people = [("A", "#3b82c4", "Ana Souza (you)", "ana.souza@school.com", "Owner"), ("P", "#e07a5f", "Pedro Lima", "pedro.lima@school.com", "Editor ▾"), ("H", "#4c9f9a", "Prof. Heitor", "prof.heitor@school.com", "Commenter ▾")]
        pl = "".join(f'<div style="display:flex;align-items:center;gap:16px;padding:10px 0"><span style="width:46px;height:46px;border-radius:50%;background:{c};color:#fff;font:700 20px Inter;display:flex;align-items:center;justify-content:center">{a}</span><div style="flex:1"><div style="font:600 20px Inter">{nm}</div><div style="font:400 16px Inter;color:#666">{em}</div></div><span style="font:500 19px Inter;color:#444">{r}</span></div>' for a, c, nm, em, r in people)
        share = f'''<div style="display:flex;gap:0;background:#f1f3f4;padding:26px;height:700px;position:relative">
<div style="width:560px;background:#fff;border-radius:22px;box-shadow:0 8px 30px rgba(0,0,0,.18);padding:26px 30px;position:relative">
<div style="font:400 30px Inter">Share "Team 7A · Research"</div>
<div style="border:2px solid #1a73e8;border-radius:8px;padding:14px 16px;font:400 19px Inter;color:#666;margin-top:20px;position:relative">{m(1,-22,-30)}Add people, groups and calendar events</div>
<div style="font:600 18px Inter;margin-top:18px">People with access</div>{pl}
<div style="font:600 18px Inter;margin-top:10px">General access</div>
<div style="display:flex;gap:14px;align-items:center;padding:10px 0;position:relative"><span style="width:46px;height:46px;border-radius:50%;background:#e8eaed;display:flex;align-items:center;justify-content:center;font-size:22px">🔒</span><div><div style="font:600 19px Inter">Restricted ▾</div><div style="font:400 16px Inter;color:#666">Only people with access can open</div></div>{m(3,-14,150)}</div>
<div style="display:flex;justify-content:space-between;margin-top:14px"><span style="border:1px solid #747775;border-radius:20px;padding:9px 22px;font:500 18px Inter;color:#0b57d0">🔗 Copy link</span><span style="background:#0b57d0;color:#fff;border-radius:20px;padding:9px 30px;font:500 18px Inter">Done</span></div></div>
<div class="menu" style="top:320px;left:380px;width:250px">{m(2,-26,210)}<div>Viewer</div><div class="hl">Commenter</div><div>✔ Editor</div><div style="border-top:1px solid #eee;color:#666">Transfer ownership</div><div style="color:#666">Remove access</div></div>
<div style="flex:1;margin-left:40px;background:#fff;border-radius:16px;box-shadow:0 4px 16px rgba(0,0,0,.12);padding:22px;position:relative">{m(4,-22,-22)}
<div style="font:700 20px Inter">Version history</div><div style="font:400 15px Inter;color:#666;margin:4px 0 14px">All versions</div>
{"".join(f'<div style="padding:10px 12px;border-radius:8px;{bg}"><div style="font:600 17px Inter">{d}</div><div style="font:400 15px Inter;color:#555;margin-top:2px"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:{c};margin-right:6px"></span>{w}</div></div>' for d, w, c, bg in [("Today, 10:42", "Pedro Lima", "#e07a5f", "background:#e8f0fe"), ("Today, 10:15", "Ana Souza", "#3b82c4", ""), ("Yesterday, 14:03", "Prof. Heitor", "#4c9f9a", ""), ("15 Feb, 09:30", "Ana Souza", "#3b82c4", "")])}
<div style="margin-top:16px;position:relative"><span style="background:#0b57d0;color:#fff;border-radius:18px;padding:8px 18px;font:500 16px Inter;white-space:nowrap">Restore this version</span>{m(5,-14,-30)}</div></div>
</div>'''
        return head("WORKSPACE HOW-TO", "Share and work together in Drive", "Follow the numbers to share a file with your team and to see every change.") + \
            real_print("share", f'<div style="margin-top:36px;zoom:1.3">{chrome("docs.google.com", share)}</div>') + \
            steps(["Open your file and click <b>Share</b>. Type your classmates' school emails.", "Choose the permission: <b>Viewer</b>, <b>Commenter</b> or <b>Editor</b>.", "Keep <b>General access: Restricted</b>. Only the people you add can open it.", "Open <b>File → Version history → See version history</b> to see every change and who made it.", "Click an old version and <b>Restore this version</b> if something was deleted by mistake.", "To comment: select a text, click <b>＋💬</b> (or Ctrl + Alt + M) and write your note."]) + \
            '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:34px">' + "".join(f'<div style="background:#faf6ea;border-radius:18px;padding:20px 22px"><div style="font:800 26px Inter;color:#1f5a94">{a}</div><div style="font:400 22px/1.4 Inter;margin-top:6px">{b}</div></div>' for a, b in [("Viewer", "reads only"), ("Commenter", "reads + comments"), ("Editor", "changes everything")]) + '</div>' + \
            tip("Never share a school file with <b>Anyone with the link</b>. Anybody who gets the link can open it, even people you don't know.")
    if n == 4:
        res = [("Sponsored", "watertours.com", "Parnaíba River Tours · Book now!", "Boat trips with 30% discount. Visit the Delta...", True),
               ("", "www.gov.br › ana", "Bacia do Parnaíba · Agência Nacional de Águas", "Information about the Parnaíba river basin, water levels and reports...", False),
               ("", "www.pi.gov.br › meio-ambiente", "Rio Parnaíba: monitoramento da qualidade da água", "The state government publishes data about the water of the Parnaíba...", False)]
        rs = "".join(f'<div style="margin-top:22px;{"background:#fff7e0;border-radius:10px;padding:10px 12px;margin-left:-12px;position:relative" if ad else ""}">{m(5,-8,-44) if ad else ""}<div style="font:400 16px Inter;color:#202124">{"<b>"+lab+"</b> · " if lab else ""}{site}</div><div style="font:400 24px Inter;color:#1a0dab;margin-top:4px">{t}</div><div style="font:400 17px Inter;color:#4d5156;margin-top:4px">{d}</div></div>' for lab, site, t, d, ad in res)
        g = f'''<div style="padding:26px 34px 30px;height:690px;position:relative">
<div style="display:flex;align-items:center;gap:26px"><span style="font:500 40px Inter;letter-spacing:-1px"><span style="color:#4285f4">G</span><span style="color:#ea4335">o</span><span style="color:#fbbc05">o</span><span style="color:#4285f4">g</span><span style="color:#34a853">l</span><span style="color:#ea4335">e</span></span>
<div style="flex:1;border-radius:26px;box-shadow:0 1px 6px rgba(32,33,36,.28);padding:13px 22px;font:400 21px Inter;display:flex;align-items:center;gap:10px;position:relative">{m(1,-22,-14)}<span style="background:#fff3c4">"Parnaíba river"</span> <span style="background:#ffe1d6">site:gov.br</span> <span style="background:#d6ecff">−tours</span><span style="margin-left:auto;font-size:24px;position:relative">📷{m(2,-36,-6)}</span><span style="font-size:22px">🔍</span></div></div>
<div style="display:flex;gap:28px;margin:20px 0 0 140px;font:400 18px Inter;color:#5f6368;border-bottom:1px solid #ebebeb;padding-bottom:12px"><span style="color:#1a73e8;border-bottom:3px solid #1a73e8;padding-bottom:9px">All</span><span>Images</span><span>News</span><span>Videos</span><span>More</span><span style="margin-left:auto;position:relative">Tools{m(3,-34,10)}</span></div>
<div style="margin-left:140px;width:640px">{rs}</div>
<div class="menu" style="top:150px;right:40px;width:270px">{m(4,-24,230)}<div>Any time</div><div>Past hour</div><div>Past 24 hours</div><div>Past week</div><div class="hl">Past year</div><div>Custom range...</div></div>
</div>'''
        ops = [("\" \"", "\"tree octopus\"", "finds the exact phrase"), ("−", "jaguar −car", "removes a word"), ("site:", "bullying site:gov.br", "searches inside one website or domain"), ("OR", "podcast OR radio", "finds one word or the other"), ("filetype:", "bullying filetype:pdf", "finds only one type of file")]
        tb = '<table class="calc"><tr><th>OPERATOR</th><th>EXAMPLE</th><th>WHAT IT DOES</th></tr>' + "".join(f'<tr><td style="font:700 26px Space Mono;text-align:center">{a}</td><td style="font-family:Space Mono">{b}</td><td>{c}</td></tr>' for a, b, c in ops) + '</table>'
        return head("WORKSPACE HOW-TO", "Google Search like a pro", "Combine operators and tools to find exactly what you need.") + \
            real_print("search", f'<div style="margin-top:36px;zoom:1.22">{chrome("google.com/search", g)}</div>') + \
            steps(["Use <b>operators</b> in the search bar: quotation marks, minus and site:.", "Click the <b>camera</b> (Google Lens) to search with a picture.", "Click <b>Tools</b> to show more options under the search bar.", "Choose a date: <b>Past year</b> shows only recent results.", "Look for the word <b>Sponsored</b>: it is an ad, not the best answer.", "Open two or three results and <b>compare</b> them before you decide."]) + tb + \
            tip("Not happy with the results? Change your keywords! Use a synonym, add a place or a date, or remove a word.")
    if n == 13:
        doc = f'''<div style="padding:10px 24px;display:flex;align-items:center;gap:16px;border-bottom:1px solid #eee"><span style="width:40px;height:52px;background:#4285f4;border-radius:5px"></span><div><div style="font:400 24px Inter">Podcast Script · Team 3</div><div style="font:400 17px Inter;color:#444;margin-top:6px;word-spacing:14px">File Edit View Insert Format Tools Extensions Help</div></div>
<span style="margin-left:auto;border:2px solid #1e8e3e;color:#1e8e3e;border-radius:20px;padding:10px 20px;font:600 19px Inter;position:relative">{m(1,-30,-24)}✎ Suggesting ▾</span><span style="background:#c2e7ff;border-radius:22px;padding:12px 26px;font:600 20px Inter">🔒 Share</span></div>
<div style="display:flex;background:#f8f9fa;padding:24px 20px 30px;gap:20px;position:relative">
<div style="flex:1;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.2);padding:34px 40px;font:400 20px/1.7 Inter">
<div style="font:700 26px Inter;margin-bottom:12px">Episode 1 · Not a Joke</div>
<table style="border-collapse:collapse;width:100%;font:400 18px/1.5 Inter"><tr style="background:#f1f3f4"><td style="border:1px solid #ddd;padding:6px 10px;font-weight:700;width:110px">WHO</td><td style="border:1px solid #ddd;padding:6px 10px;font-weight:700">WHAT</td><td style="border:1px solid #ddd;padding:6px 10px;font-weight:700;width:130px">SOUND</td></tr>
<tr><td style="border:1px solid #ddd;padding:6px 10px">♪</td><td style="border:1px solid #ddd;padding:6px 10px;color:#666">Intro music, 5 seconds</td><td style="border:1px solid #ddd;padding:6px 10px">music fades</td></tr>
<tr><td style="border:1px solid #ddd;padding:6px 10px">HOST 1</td><td style="border:1px solid #ddd;padding:6px 10px;position:relative">Hi! Welcome to <i>Not a Joke</i>. Today we talk about <span style="color:#1e8e3e;text-decoration:line-through">the implementation of anti-bullying policies</span> <span style="color:#1e8e3e;border-bottom:2px solid #1e8e3e">how schools fight bullying</span>.{m(2,-10,-36)}</td><td style="border:1px solid #ddd;padding:6px 10px">-</td></tr>
<tr><td style="border:1px solid #ddd;padding:6px 10px">HOST 2</td><td style="border:1px solid #ddd;padding:6px 10px"><span style="background:#fce8b2">In Brazil, bullying is a crime since 2024.</span></td><td style="border:1px solid #ddd;padding:6px 10px">-</td></tr></table></div>
<div style="width:330px;display:flex;flex-direction:column;gap:16px">
<div style="background:#fff;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,.18);padding:16px;position:relative">{m(3,-22,-22)}<div style="font:600 17px Inter">Pedro Lima</div><div style="font:400 16px/1.4 Inter;margin-top:6px">Replace: "the implementation of..." with "how schools fight bullying"</div><div style="display:flex;gap:12px;margin-top:10px;font:700 22px Inter"><span style="color:#1e8e3e">✔</span><span style="color:#d93025">✘</span></div></div>
<div style="background:#fff;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,.18);padding:16px;position:relative">{m(4,-22,-22)}<div style="font:600 17px Inter">Lara Costa</div><div style="font:400 16px/1.4 Inter;margin-top:6px"><span style="color:#1a73e8">@Ana Souza</span> can you add the source of this fact?</div><div style="font:400 14px Inter;color:#666;margin-top:6px">Assigned to Ana Souza</div><div style="margin-top:10px;font:600 15px Inter;color:#1a73e8;position:relative">Resolve ✓{m(5,-14,90)}</div></div></div></div>'''
        menu = '<div style="display:flex;gap:30px;margin-top:30px;align-items:flex-start"><div style="width:340px;flex:none;background:#fff;border-radius:14px;box-shadow:0 6px 20px rgba(0,0,0,.18);padding:10px 0;font:400 22px Inter">' + "".join(f'<div style="padding:14px 24px;{bg}"><b>{a}</b><div style="font:400 17px Inter;color:#555">{b}</div></div>' for a, b, bg in [("✎ Editing", "Edit the document directly", ""), ("✎ Suggesting", "Edits become suggestions", "background:#e6f4ea"), ("👁 Viewing", "Read or print the final document", "")]) + '</div><div style="flex:1"><div class="lab">Colours tell the story</div><p class="intro" style="margin-top:8px">In suggesting mode, new text is <span style="color:#1e8e3e;border-bottom:3px solid #1e8e3e">underlined</span> and removed text is <span style="color:#1e8e3e;text-decoration:line-through">crossed out</span>. Nothing changes until the author clicks ✔.</p></div></div>'
        return head("WORKSPACE HOW-TO", "Suggest and comment in Docs", "Write your script as a team without deleting each other's work.") + \
            real_print("suggest", f'<div style="margin-top:36px;zoom:1.2">{chrome("docs.google.com", doc)}</div>') + menu + \
            steps(["Click the pencil at the top right and choose <b>Suggesting</b>.", "Type or delete: your changes appear in colour, as suggestions.", "The author clicks <b>✔ Accept</b> or <b>✘ Reject</b> on each suggestion.", "Type <b>@</b> and a name in a comment to give a task to a classmate.", "When the task is done, click <b>Resolve</b>. The comment is saved in the history.", "Use a table: <b>WHO · WHAT · SOUND</b>. It makes recording much easier."]) + \
            tip("Before you record, change to <b>Viewing</b> mode and read the whole script aloud. If a sentence is hard to say, make it shorter.")
    return ""


def inside(n, acc):
    if n == 3:
        pages = [(80, 40, "1"), (330, 10, "2"), (330, 160, "3"), (80, 200, "4")]
        svg = '<svg viewBox="0 0 1246 380" style="width:100%;margin-top:26px">'
        for x1, y1, a in pages:
            for x2, y2, b in pages:
                if a < b and (a, b) in [("1", "2"), ("1", "3"), ("2", "3"), ("3", "4"), ("1", "4")]:
                    svg += f'<line x1="{x1+45}" y1="{y1+55}" x2="{x2+45}" y2="{y2+55}" stroke="#3b82c4" stroke-width="4" stroke-dasharray="8 7"/>'
        for x, y, a in pages:
            svg += f'<rect x="{x}" y="{y}" width="90" height="110" rx="10" fill="#fff" stroke="#16161a" stroke-width="4"/><text x="{x+45}" y="{y+68}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34">{a}</text>'
        svg += '<text x="215" y="360" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30">1. CRAWL</text>'
        svg += '<rect x="480" y="40" width="300" height="260" rx="20" fill="#e3eef9" stroke="#3b82c4" stroke-width="4"/>' + "".join(f'<text x="505" y="{95+k*55}" font-family="Space Mono" font-size="24" font-weight="700">{w}</text><text x="760" y="{95+k*55}" text-anchor="end" font-family="Space Mono" font-size="24">{p}</text>' for k, (w, p) in enumerate([("river", "2,3"), ("Parnaíba", "2,4"), ("water", "1,2,3"), ("bridge", "4")])) + '<text x="630" y="360" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30">2. INDEX</text>'
        svg += "".join(f'<rect x="880" y="{40+k*90}" width="340" height="70" rx="14" fill="{c}"/><text x="905" y="{85+k*90}" font-family="Inter" font-weight="800" font-size="28" fill="{f}">{t}</text>' for k, (t, c, f) in enumerate([("1º  Page 2", "#3b82c4", "#fff"), ("2º  Page 4", "#e3eef9", "#16161a"), ("3º  Page 3", "#e3eef9", "#16161a")])) + '<text x="1050" y="360" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30">3. RANK</text>'
        svg += '<path d="M410 150 h50" stroke="#16161a" stroke-width="5"/><path d="M450 140 l14 10 l-14 10z"/><path d="M795 150 h60" stroke="#16161a" stroke-width="5"/><path d="M850 140 l14 10 l-14 10z"/></svg>'
        rows = [("Page 2", "✔ ✔", "8 links", "2026", "<b>15</b>"), ("Page 4", "✔ ✘", "12 links", "2025", "<b>11</b>"), ("Page 3", "✔ ✘", "2 links", "2019", "<b>4</b>")]
        tb = '<table class="calc"><tr><th>PAGE</th><th>BOTH WORDS?</th><th>LINKS FROM OTHERS</th><th>DATE</th><th>POINTS</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        return head("INSIDE THE MACHINE", "How a search engine works", "A search engine does not search the whole internet when you press Enter. It did the hard work before, in three steps.") + svg + \
            '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:18px">' + "".join(f'<div style="background:#faf6ea;border-radius:20px;padding:22px 24px;font:400 25px/1.4 Inter"><b>{a}</b> {b}</div>' for a, b in [("Crawl:", "small programs called <i>crawlers</i> or <i>spiders</i> visit pages and follow every link, day and night."), ("Index:", "the engine writes every word in a giant list, like the index at the end of a book."), ("Rank:", "when you search, it gives points to the pages and shows the best ones first.")]) + '</div>' + \
            '<div class="lab" style="margin-top:36px">You search: Parnaíba river</div>' + tb + \
            '<div class="intro" style="margin-top:20px">Page 2 wins: it has both words, many links from other sites and it is recent. Real search engines use hundreds of clues like these. Garbage in, garbage out: with vague words, even the best engine gives bad results.</div>' + \
            '<div class="chal"><div class="lab">Be the search engine</div><p>Use the index above. Which pages appear if someone searches <b>water bridge</b>? And <b>river −water</b>? Explain your answer.</p><div class="lines" style="margin:14px 0 0;height:110px;flex:none"></div></div>'
    if n == 5:
        site = '''<div style="background:#f3ecd9;padding:26px 30px;height:560px;font-family:Georgia,serif;position:relative">
<div style="display:flex;align-items:center;gap:20px;border-bottom:3px solid #6b4f2a;padding-bottom:14px"><span style="font-size:60px">🐙</span><div><div style="font:700 40px Georgia;color:#3e5f2b">Save the Tree Octopus!</div><div style="font:italic 400 20px Georgia;color:#6b4f2a">Help save the endangered Pacific Northwest Tree Octopus from extinction</div></div></div>
<div style="display:flex;gap:30px;margin-top:20px"><div style="flex:1;font:400 20px/1.55 Georgia;color:#2b2b2b">The Pacific Northwest tree octopus can be found in the forests of the Olympic Peninsula, in the USA. These animals live in trees and spend only part of their lives in water.<br><br><b>Tree octopus numbers are falling!</b> Sign our petition and wear a blue ribbon. <span style="color:#1a4c8a;text-decoration:underline">Learn the facts</span> · <span style="color:#1a4c8a;text-decoration:underline">Photos</span> · <span style="color:#1a4c8a;text-decoration:underline">Sightings</span></div>
<div style="width:320px;height:250px;border-radius:12px;background:linear-gradient(160deg,#6b8f4e,#2f4a22);display:flex;align-items:center;justify-content:center;font-size:120px">🌲</div></div>
<div style="margin-top:18px;background:#e6dcc2;border-radius:10px;padding:14px 18px;font:400 17px Georgia;color:#5a4a2e">© Kelvinic University branch of the Wild Haggis Conservation Society · last updated: 2018</div></div>'''
        tabs = [("NEW TAB 1", "Search: <b>Zapatopi</b> (the website's name)", "It is the website of Lyle Zapato, an author who creates funny invented stories."), ("NEW TAB 2", "Search: <b>tree octopus</b>", "Wikipedia: \"an Internet hoax created in 1998\". Teachers use it to test students."), ("NEW TAB 3", "Search: <b>octopus habitat</b>", "Science websites: all octopuses live in the sea. They can't live in trees.")]
        tb = "".join(f'<div style="display:flex;gap:20px;align-items:stretch;margin-top:16px"><span style="flex:none;width:170px;background:#f5b700;border-radius:14px;font:700 18px Space Mono;display:flex;align-items:center;justify-content:center;text-align:center">{a}</span><div style="flex:1;background:#fff;border:3px solid #d9d4c5;border-radius:14px;padding:14px 20px;font:400 24px/1.4 Inter">{b}<br><span style="color:#6b6658">→ {c}</span></div></div>' for a, b, c in tabs)
        fq = [("WHO?", "\"Kelvinic University\" does not exist."), ("WHEN?", "Updated in 2018, created in 1998."), ("WHY?", "To make people laugh, and to test them."), ("EVIDENCE?", "No scientists, no real data."), ("WHO ELSE?", "Nobody. Only jokes and teachers.")]
        g5 = '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:16px">' + "".join(f'<div style="background:#fff4cc;border-radius:16px;padding:16px 14px"><div style="font:800 21px Inter">{a}</div><div style="font:400 19px/1.35 Inter;margin-top:6px">{b}</div></div>' for a, b in fq) + '</div>'
        return head("INSIDE THE MACHINE", "Lateral reading in action", "This website looks serious. Don't read it from top to bottom: open new tabs and read sideways!") + \
            f'<div style="margin-top:30px;zoom:1.12">{chrome("zapatopi.net/treeoctopus", site)}</div>' + tb + \
            '<div class="lab" style="margin-top:30px">The five questions</div>' + g5 + \
            '<div class="chal"><div class="lab">Your turn</div><p>Your teacher shows a new website. Open three new tabs and search for the author, the organisation and the main fact. Is it reliable?</p><div class="lines" style="margin:14px 0 0;height:110px;flex:none"></div></div>'
    if n == 6:
        svg = '''<svg viewBox="0 0 1246 430" style="width:100%;margin-top:26px"><defs><marker id="ah6" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#16161a"/></marker></defs>
<rect x="10" y="40" width="250" height="200" rx="22" fill="#fff4cc" stroke="#f5b700" stroke-width="4"/>''' + "".join(f'<circle cx="{60+(k%4)*50}" cy="{95+(k//4)*55}" r="20" fill="#d9d4c5"/>' for k in range(12)) + '''
<text x="135" y="280" text-anchor="middle" font-family="Inter" font-weight="800" font-size="27">1. Real photos</text><text x="135" y="312" text-anchor="middle" font-family="Inter" font-size="22">thousands of examples</text>
<line x1="270" y1="140" x2="410" y2="140" stroke="#16161a" stroke-width="5" marker-end="url(#ah6)"/>
<rect x="420" y="50" width="300" height="180" rx="22" fill="#16161a"/><text x="570" y="130" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34" fill="#fff">FORGER</text><text x="570" y="172" text-anchor="middle" font-family="Inter" font-size="22" fill="#f5b700">creates a fake face</text>
<line x1="730" y1="140" x2="880" y2="140" stroke="#16161a" stroke-width="5" marker-end="url(#ah6)"/>
<rect x="890" y="50" width="340" height="180" rx="22" fill="#f5b700"/><text x="1060" y="130" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34">DETECTIVE</text><text x="1060" y="172" text-anchor="middle" font-family="Inter" font-size="22">says: real or fake?</text>
<path d="M1060 240 C1060 380 570 380 570 245" fill="none" stroke="#e07a5f" stroke-width="5" stroke-dasharray="12 8" marker-end="url(#ah6)"/>
<text x="815" y="400" text-anchor="middle" font-family="Inter" font-weight="800" font-size="25" fill="#e07a5f">"Fake! Your eyes are wrong." The forger learns and tries again.</text></svg>'''
        rows = [("1", "a blur of colours", "100%"), ("100", "a face with strange eyes", "90%"), ("10,000", "a face with odd hands and ears", "60%"), ("1,000,000", "a face that looks real", "50%: just guessing!")]
        tb = '<table class="calc"><tr><th>ROUND</th><th>THE FORGER MAKES...</th><th>DETECTIVE IS RIGHT</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        clues = [("✋", "hands and fingers"), ("🔤", "text and letters"), ("👂", "ears, teeth, glasses"), ("💡", "light and shadows"), ("🧱", "strange backgrounds"), ("🔎", "the original source")]
        cl = '<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:14px;margin-top:16px">' + "".join(f'<div style="background:#faf6ea;border-radius:16px;padding:16px 10px;text-align:center"><div style="font-size:42px">{a}</div><div style="font:600 20px/1.3 Inter;margin-top:6px">{b}</div></div>' for a, b in clues) + '</div>'
        return head("INSIDE THE MACHINE", "How a deepfake is made", "Many AI images are made by two programs that play a game: a <b>forger</b> and a <b>detective</b>. They learn from each other.") + svg + \
            '<div class="lab" style="margin-top:20px">The game, round after round</div>' + tb + \
            '<div class="intro" style="margin-top:18px">At the end, even the detective can\'t see the difference. This is why our eyes are not enough. The clues below help today, but AI gets better every year. The last clue never stops working: <b>find the original source</b>.</div>' + \
            '<div class="lab" style="margin-top:26px">Where to look</div>' + cl + \
            '<div class="chal"><div class="lab">Think like a fact-checker</div><p>A video shows a famous footballer saying he will play for your city\'s team. Write three things you would check before you believe or share it.</p><div class="lines" style="margin:14px 0 0;height:110px;flex:none"></div></div>'
    if n == 14:
        W, H = 1246, 360
        wave = " ".join(f"{20+x*1.2:.1f},{180-120*math.sin(x/38)*math.exp(-((x-500)/600)**2):.1f}" for x in range(0, 1000))
        pts = ""
        for k in range(0, 1000, 50):
            y = 180 - 120 * math.sin(k / 38) * math.exp(-((k - 500) / 600) ** 2)
            x = 20 + k * 1.2
            pts += f'<line x1="{x:.0f}" y1="180" x2="{x:.0f}" y2="{y:.0f}" stroke="{acc}" stroke-width="6"/><circle cx="{x:.0f}" cy="{y:.0f}" r="9" fill="#16161a"/>'
        svg = f'<svg viewBox="0 0 {W} {H}" style="width:100%;margin-top:26px"><line x1="10" y1="180" x2="1236" y2="180" stroke="#d9d4c5" stroke-width="3"/><polyline points="{wave}" fill="none" stroke="#b9b29c" stroke-width="4"/>{pts}<text x="20" y="345" font-family="Inter" font-weight="700" font-size="24" fill="#6b6658">grey line = the real sound wave · dots = the measurements (samples) saved as numbers</text></svg>'
        rows = [("📞 Phone call", "8,000", "voices only"), ("💿 CD music", "44,100", "very real"), ("🎬 Video", "48,000", "very real")]
        tb = '<table class="calc"><tr><th>TYPE</th><th>SAMPLES PER SECOND</th><th>QUALITY</th></tr>' + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in r) + "</tr>" for r in rows) + "</table>"
        aud = '<div style="margin-top:30px;border:3px solid #d9d4c5;border-radius:18px;overflow:hidden"><div style="background:#2b2d31;padding:12px 18px;display:flex;gap:16px;align-items:center;font:600 18px Inter;color:#fff"><span>▶</span><span>■</span><span>●</span><span style="margin-left:auto;color:#aaa">audio editor</span></div><svg viewBox="0 0 1240 210" style="width:100%;display:block;background:#3a3d44">'
        import random as _r
        _r.seed(7)
        for x in range(0, 1240, 6):
            amp = 8 if (x < 60 or 520 < x < 600 or x > 1180) else (_r.random() * 70 + 20)
            if 760 < x < 860: amp = _r.random() * 30 + 10
            aud += f'<line x1="{x}" y1="{105-amp}" x2="{x}" y2="{105+amp}" stroke="#7aa7e6" stroke-width="3"/>'
        aud += '<rect x="760" y="0" width="100" height="210" fill="#ffffff" opacity=".22"/><rect x="760" y="0" width="100" height="210" fill="none" stroke="#f5b700" stroke-width="4"/>'
        aud += '<text x="770" y="200" font-family="Inter" font-weight="800" font-size="20" fill="#f5b700">"umm..." → cut</text><text x="530" y="30" font-family="Inter" font-weight="700" font-size="20" fill="#fff">pause</text><text x="80" y="30" font-family="Inter" font-weight="700" font-size="20" fill="#fff">HOST 1</text><text x="620" y="30" font-family="Inter" font-weight="700" font-size="20" fill="#fff">HOST 2</text></svg></div>'
        return head("INSIDE THE MACHINE", "How sound becomes digital", "Sound is a wave in the air. A microphone measures this wave many times per second, and the computer saves each measurement as a number.") + svg + tb + \
            '<div class="intro" style="margin-top:18px">More samples mean better quality, but bigger files. A 3-minute podcast in WAV is about <b>30 MB</b>. The same podcast in MP3 is about <b>3 MB</b>: the computer removes sounds our ears hardly notice.</div>' + aud + \
            '<div class="intro" style="margin-top:14px">In the editor, loud parts are tall and silence is flat. Select a mistake, press <b>Delete</b>, and listen again.</div>' + \
            '<div class="chal"><div class="lab">Do the maths</div><p>A CD measures sound 44,100 times per second. How many measurements are there in a 3-minute podcast? (Tip: 3 minutes = 180 seconds.)</p><div class="lines" style="margin:14px 0 0;height:90px;flex:none"></div></div>'
    return ""
