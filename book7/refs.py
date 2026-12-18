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
 "BRASIL. [Constituição (1988)]. <b>Constituição da República Federativa do Brasil de 1988</b>. Brasília: Presidência da República, 1988. Art. 5º, X. Disponível em: https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm. " + AC,
 "BRASIL. <b>Lei nº 8.069, de 13 de julho de 1990</b>. Dispõe sobre o Estatuto da Criança e do Adolescente. Brasília: Presidência da República, 1990. Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l8069.htm. " + AC,
 "BRASIL. <b>Lei nº 9.610, de 19 de fevereiro de 1998</b>. Altera, atualiza e consolida a legislação sobre direitos autorais. Brasília: Presidência da República, 1998. Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l9610.htm. " + AC,
 "BRASIL. <b>Lei nº 13.709, de 14 de agosto de 2018</b>. Lei Geral de Proteção de Dados Pessoais (LGPD). Brasília: Presidência da República, 2018. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm. " + AC,
 "BRASIL. <b>Lei nº 15.100, de 13 de janeiro de 2025</b>. Dispõe sobre a utilização de aparelhos eletrônicos portáteis pessoais nos estabelecimentos de ensino. Brasília: Presidência da República, 2025. Disponível em: https://www.planalto.gov.br. " + AC,
 "BRASIL. <b>Lei nº 15.211, de 17 de setembro de 2025</b>. Estatuto Digital da Criança e do Adolescente (ECA Digital). Brasília: Presidência da República, 2025. Disponível em: https://www.planalto.gov.br. " + AC,
]
WORKS = [
 "BOOLE, George. <b>An investigation of the laws of thought</b>. London: Walton and Maberly, 1854.",
 "COMMON SENSE EDUCATION. <b>Digital Citizenship Curriculum</b>: grade 7. San Francisco: Common Sense Media, 2024. Disponível em: https://www.commonsense.org/education/digital-citizenship. " + AC,
 "HORTON, Donald; WOHL, R. Richard. Mass communication and para-social interaction. <b>Psychiatry</b>, v. 19, n. 3, p. 215-229, 1956.",
 "NIGHTINGALE, Florence. <b>Notes on matters affecting the health, efficiency, and hospital administration of the British Army</b>. London: Harrison and Sons, 1858.",
 "WARREN, Samuel D.; BRANDEIS, Louis D. The right to privacy. <b>Harvard Law Review</b>, v. 4, n. 5, p. 193-220, 1890.",
 "GILES, Jim. Internet encyclopaedias go head to head. <b>Nature</b>, v. 438, p. 900-901, 2005.",
 "WINEBURG, Sam; McGREW, Sarah. Lateral reading and the nature of expertise: reading less and learning more when evaluating digital information. <b>Teachers College Record</b>, v. 121, n. 11, 2019.",
 "WINEBURG, Sam <i>et al</i>. Lateral reading on the open Internet: a district-wide field study in high school government classes. <b>Journal of Educational Psychology</b>, v. 114, n. 5, p. 893-909, 2022.",
]
NEWS = [
 "CADWALLADR, Carole; GRAHAM-HARRISON, Emma. Revealed: 50 million Facebook profiles harvested for Cambridge Analytica. <b>The Guardian</b>, London, 17 mar. 2018.",
 "DATA PROTECTION COMMISSION. <b>Decision in the matter of TikTok Technology Limited</b>. Dublin: DPC, 15 set. 2023. Disponível em: https://www.dataprotection.ie. " + AC,
 "FEDERAL TRADE COMMISSION. FTC imposes $5 billion penalty and sweeping new privacy restrictions on Facebook. <b>FTC</b>, Washington, 24 jul. 2019. Disponível em: https://www.ftc.gov. " + AC,
 "GOOGLE. New research: how effective is basic account hygiene at preventing hijacking. <b>Google Security Blog</b>, 17 maio 2019. Disponível em: https://security.googleblog.com. " + AC,
 "SENADO FEDERAL. ECA Digital é sancionado. <b>Agência Senado</b>, Brasília, 17 set. 2025. Disponível em: https://www12.senado.leg.br/noticias. " + AC,
 "STANFORD HISTORY EDUCATION GROUP. <b>Evaluating information</b>: the cornerstone of civic online reasoning. Stanford: Stanford University, 2016. Disponível em: https://purl.stanford.edu/fv751yt5934. " + AC,
 "WIKIMEDIA FOUNDATION. Wikipedia 25. <b>Wikimedia Foundation</b>, San Francisco, jan. 2026. Disponível em: https://wikimediafoundation.org. " + AC,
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
    f7 = json.load(open(os.path.join(D, "img", "commons7.json"))) if os.path.exists(os.path.join(D, "img", "commons7.json")) else {}
    cred = json.load(open(os.path.join(D, "img", "credits.json")))
    out = []
    for k in used:
        if k in f7:
            a, l = (cred.get(k, "Wikimedia Commons · ").split(" · ") + [""])[:2]
            a, t, f = a.upper(), f7[k].rsplit(".", 1)[0], f7[k]
            l = l.replace("Public domain", "Domínio público")
        elif k in IMG:
            a, t, l, f = IMG[k]
        else:
            continue
        url = f"Disponível em: {W(f)}. " if f else "Disponível em: https://commons.wikimedia.org. "
        out.append((a, f"{a}. <b>{t}</b>. [<i>S. l.</i>]: Wikimedia Commons, [<i>s. d.</i>]. 1 imagem. {('Licença: ' + l + '. ') if l else ''}{url}{AC}"))
    return [x for _, x in sorted(out, key=lambda z: z[0])]

def sections(used):
    return [("Documentos curriculares e materiais de base", DOCS), ("Legislação", LAWS), ("Livros, artigos e filmes", WORKS),
            ("Reportagens e sites", NEWS), ("Imagens", _imgs(used))]
