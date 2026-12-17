import json, os
D = os.path.dirname(__file__)
AC = "Acesso em: 17 dez. 2026."
def W(t): return f"https://commons.wikimedia.org/wiki/File:{t.replace(' ', '_')}"

DOCS = [
 "BRASIL. Ministério da Educação. <b>Base Nacional Comum Curricular</b>. Brasília: MEC, 2018. Disponível em: http://basenacionalcomum.mec.gov.br. " + AC,
 "BRASIL. Ministério da Educação. Conselho Nacional de Educação. <b>Resolução CNE/CP nº 1, de 11 de novembro de 2026</b>. Institui diretrizes para o uso da inteligência artificial na educação. Brasília: MEC, 2026.",
 "INTERNATIONAL BACCALAUREATE ORGANIZATION. <b>MYP: Design guide</b>. Cardiff: IBO, 2014.",
 "WEBSTER, Maria Helena; KIELING, Camila Garcia. <b>InterAção</b>: educação digital: eu, tecnológico. 1. ed. São Paulo: Editora do Brasil, 2026. Manual do professor.",
 "DIA LAB. <b>Trilha 1</b>: 6º e 7º anos: ensino fundamental. [<i>S. l.</i>]: DIA Lab, [2026]. Material didático.",
]
LAWS = [
 "BRASIL. <b>Lei nº 13.709, de 14 de agosto de 2018</b>. Lei Geral de Proteção de Dados Pessoais (LGPD). Brasília: Presidência da República, 2018. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm. " + AC,
 "BRASIL. <b>Lei nº 15.100, de 13 de janeiro de 2025</b>. Dispõe sobre a utilização de aparelhos eletrônicos portáteis pessoais nos estabelecimentos de ensino. Brasília: Presidência da República, 2025. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15100.htm. " + AC,
 "BRASIL. <b>Lei nº 15.211, de 17 de setembro de 2025</b>. Estatuto Digital da Criança e do Adolescente (ECA Digital). Brasília: Presidência da República, 2025. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm. " + AC,
 "BRASIL. <b>Lei nº 7.716, de 5 de janeiro de 1989</b>. Define os crimes resultantes de preconceito de raça ou de cor. Brasília: Presidência da República, 1989. Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l7716.htm. " + AC,
 "BRASIL. <b>Lei nº 13.185, de 6 de novembro de 2015</b>. Institui o Programa de Combate à Intimidação Sistemática (Bullying). Brasília: Presidência da República, 2015. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13185.htm. " + AC,
 "BRASIL. <b>Lei nº 14.811, de 12 de janeiro de 2024</b>. Institui medidas de proteção à criança e ao adolescente contra a violência nos estabelecimentos educacionais e tipifica os crimes de bullying e cyberbullying. Brasília: Presidência da República, 2024. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/lei/l14811.htm. " + AC,
 "BRASIL. Tribunal Superior Eleitoral. <b>Resolução nº 23.732, de 27 de fevereiro de 2024</b>. Altera a Res.-TSE nº 23.610/2019, que dispõe sobre a propaganda eleitoral. Brasília: TSE, 2024. Disponível em: https://www.tse.jus.br/legislacao/compilada/res/2024/resolucao-no-23-732-de-27-de-fevereiro-de-2024. " + AC,
]
WORKS = [
 "2001: uma odisseia no espaço. Direção: Stanley Kubrick. Reino Unido; Estados Unidos: Metro-Goldwyn-Mayer, 1968. 1 filme (149 min).",
 "BUOLAMWINI, Joy; GEBRU, Timnit. Gender shades: intersectional accuracy disparities in commercial gender classification. <b>Proceedings of Machine Learning Research</b>, v. 81, p. 77-91, 2018.",
 "DASTIN, Jeffrey. Amazon scraps secret AI recruiting tool that showed bias against women. <b>Reuters</b>, San Francisco, 10 out. 2018.",
 "NIGHTINGALE, Florence. <b>Notes on matters affecting the health, efficiency, and hospital administration of the British Army</b>. London: Harrison and Sons, 1858.",
 "SILVA, Tarcízio. <b>Racismo algorítmico</b>: inteligência artificial e discriminação nas redes digitais. São Paulo: Edições Sesc SP, 2022.",
 "VOSOUGHI, Soroush; ROY, Deb; ARAL, Sinan. The spread of true and false news online. <b>Science</b>, v. 359, n. 6380, p. 1146-1151, 2018.",
 "ROSENBLATT, Frank. The perceptron: a probabilistic model for information storage and organization in the brain. <b>Psychological Review</b>, v. 65, n. 6, p. 386-408, 1958.",
 "TRAVERS, Jeffrey; MILGRAM, Stanley. An experimental study of the small world problem. <b>Sociometry</b>, v. 32, n. 4, p. 425-443, 1969.",
 "TURING, Alan M. Computing machinery and intelligence. <b>Mind</b>, v. 59, n. 236, p. 433-460, 1950.",
]
NEWS = [
 "ACCESSING MISD programs through the Google apps launcher. [<i>S. l.</i>]: Midland ISD Instructional Technology, [2022]. 1 vídeo. Disponível em: https://www.youtube.com/watch?v=dR1SMHTYFrs. Acesso em: 17 dez. 2026. Quadro usado como captura de tela.",
 "HOW TO COMPOSE and send an email in Gmail: step-by-step guide. [<i>S. l.</i>]: Howto Villa, [2025]. 1 vídeo. Disponível em: https://www.youtube.com/watch?v=7V6oUzoLFoA. Acesso em: 17 dez. 2026. Quadro usado como captura de tela.",
 "HOW TO CREATE a folder and subfolder in Google Drive 2026. [<i>S. l.</i>]: Learn with Limon, [2026]. 1 vídeo. Disponível em: https://www.youtube.com/watch?v=T7fGOxle5_8. Acesso em: 17 dez. 2026. Quadro usado como captura de tela.",
 "HOW TO ADD multiple choice and short answer in Google Forms (tutorial 2026). [<i>S. l.</i>]: Just Kristers, [2026]. 1 vídeo. Disponível em: https://www.youtube.com/watch?v=5EeXtGpwWdY. Acesso em: 17 dez. 2026. Quadro usado como captura de tela.",
 "STRATVERT, Kevin. Google Docs tutorial for beginners: everything you need to know. [<i>S. l.</i>]: Kevin Stratvert, [2025]. 1 vídeo. Disponível em: https://www.youtube.com/watch?v=aoMMDlwEtwM. Acesso em: 17 dez. 2026. Quadro usado como captura de tela.",
 "BOSTON GLOBE. NASA computer programming pioneer Margaret Hamilton dies at 90. <b>The Boston Globe</b>, Boston, 8 out. 2026. Disponível em: https://www.bostonglobe.com/2026/10/08/metro/nasa-computer-programming-pioneer-margaret-hamilton-dies-at-90/. " + AC,
 "FULL FACT. Viral pictures of Pope Francis wearing puffer jacket are AI-generated. <b>Full Fact</b>, London, mar. 2023. Disponível em: https://fullfact.org/news/puffer-coat-pope-ai-generated/. " + AC,
 "META. Labeling AI content. <b>Meta Transparency Center</b>, 2024. Disponível em: https://transparency.meta.com/governance/tracking-impact/labeling-ai-content. " + AC,
 "MIT NEWS. Apollo code developer Margaret Hamilton receives Presidential Medal of Freedom. <b>MIT News</b>, Cambridge, 17 nov. 2016. Disponível em: https://news.mit.edu/2016/apollo-code-developer-margaret-hamilton-receives-presidential-medal-of-freedom-1117. " + AC,
 "NBC NEWS. AI-generated images of Pope Francis in puffer jacket fool the internet. <b>NBC News</b>, New York, mar. 2023. Disponível em: https://www.nbcnews.com/tech/pope-francis-ai-generated-images-fool-internet-rcna76838. " + AC,
 "NOBEL PRIZE OUTREACH. The Nobel Prize in Chemistry 2024: press release. <b>NobelPrize.org</b>, Stockholm, 9 out. 2024. Disponível em: https://www.nobelprize.org/prizes/chemistry/2024/press-release/. " + AC,
 "SMITHSONIAN NATIONAL AIR AND SPACE MUSEUM. Margaret Hamilton. <b>Smithsonian</b>, Washington, DC. Disponível em: https://airandspace.si.edu/amp-stories/margaret-hamilton. " + AC,
 "SNOPES. Is this a real photo of Pope Francis in a puffy coat? <b>Snopes</b>, mar. 2023. Disponível em: https://www.snopes.com/fact-check/not-real-photo-pope-in-puffy-coat. " + AC,
]
# images: key -> (author, title, licence, commons file)
IMG = {
 "ada": ("CHALON, Alfred Edward", "Ada Lovelace", "Domínio público", "Ada Lovelace portrait.jpg"),
 "aldrin": ("ARMSTRONG, Neil; NASA", "Buzz Aldrin on the Moon, Apollo 11", "Domínio público", "Aldrin Apollo 11 original.jpg"),
 "eniac": ("U.S. ARMY", "ENIAC", "Domínio público", "Eniac.jpg"),
 "turing": ("AUTOR DESCONHECIDO", "Alan Turing aged 16", "Domínio público", "Alan Turing Aged 16.jpg"),
 "louvre": ("WIKIMEDIA COMMONS", "Louvre Museum", "CC BY-SA", "Louvre Museum Wikimedia Commons.jpg"),
 "gutenberg": ("NEW YORK PUBLIC LIBRARY", "Gutenberg Bible, Lenox Copy", "CC BY-SA", "Gutenberg Bible, Lenox Copy, New York Public Library, 2009. Pic 01.jpg"),
 "wecando": ("MILLER, J. Howard", "We Can Do It!", "Domínio público", "We Can Do It!.jpg"),
 "sna": ("WIKIMEDIA COMMONS", "Social network analysis visualization", "Domínio público", "Social Network Analysis Visualization.png"),
 "hopper": ("U.S. NAVY", "Grace Hopper", "Domínio público", "Grace Hopper.jpg"),
 "deepblue": ("WIKIMEDIA COMMONS", "Deep Blue", "CC BY 2.0", "Deep Blue.jpg"),
 "punch": ("WIKIMEDIA COMMONS", "Punched card", "Domínio público", "Blue-punch-card-front-horiz.png"),
 "social": ("WIKIMEDIA COMMONS", "Social network diagram", "Domínio público", "Social Network Diagram (segment).svg"),
 "neural": ("WIKIMEDIA COMMONS", "Colored neural network", "CC BY-SA 3.0", "Colored neural network.svg"),
 "lock": ("WIKIMEDIA COMMONS", "Lock icon", "Domínio público", "Lock-green.svg"),
 "myoglobin": ("WIKIMEDIA COMMONS", "Myoglobin", "Domínio público", "Myoglobin.png"),
 "hamilton": ("DRAPER LABORATORY; NASA", "Margaret Hamilton with the Apollo source code", "Domínio público", "Margaret Hamilton - restoration.jpg"),
 "popefake": ("XAVIER, Pablo (com Midjourney)", "Pope Francis in puffy winter jacket", "Domínio público", "Pope Francis in puffy winter jacket.jpg"),
 "popereal": ("KOREA.NET", "Pope Francis in Korea, Haemi Castle", "CC BY-SA 2.0", "Pope Francis Korea Haemi Castle 19.jpg"),
 "alexandria": ("WIKIMEDIA COMMONS", "Library of Alexandria (illustration)", "Domínio público", None),
}

def _imgs(used):
    f1 = json.load(open("/tmp/claude-0/s/986687334189/scratchpad/wm/found1.json")) if os.path.exists("/tmp/claude-0/s/986687334189/scratchpad/wm/found1.json") else {}
    cred = json.load(open(os.path.join(D, "img", "credits.json")))
    out = []
    for k in used:
        if k in IMG:
            a, t, l, f = IMG[k]
        elif k in f1:
            art, lic = cred.get(k, " · ").split(" · ")[0], f1[k].get("lic", "")
            a, t, l, f = art.upper(), f1[k]["t"].rsplit(".", 1)[0], lic.replace("Public domain", "Domínio público"), f1[k]["t"]
        else:
            continue
        url = f"Disponível em: {W(f)}. " if f else "Disponível em: https://commons.wikimedia.org. "
        out.append((a, f"{a}. <b>{t}</b>. [<i>S. l.</i>]: Wikimedia Commons, [<i>s. d.</i>]. 1 imagem. Licença: {l}. {url}{AC}"))
    return [x for _, x in sorted(out, key=lambda z: z[0])]

def sections(used):
    return [("Documentos curriculares e materiais de base", DOCS), ("Legislação", LAWS), ("Livros, artigos e filmes", WORKS),
            ("Reportagens e sites", NEWS), ("Imagens", _imgs(used))]
