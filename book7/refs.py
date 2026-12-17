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
 "BRASIL. <b>Lei nº 7.716, de 5 de janeiro de 1989</b>. Define os crimes resultantes de preconceito de raça ou de cor. Brasília: Presidência da República, 1989. Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l7716.htm. " + AC,
 "BRASIL. <b>Lei nº 9.610, de 19 de fevereiro de 1998</b>. Altera, atualiza e consolida a legislação sobre direitos autorais. Brasília: Presidência da República, 1998. Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l9610.htm. " + AC,
 "BRASIL. <b>Lei nº 13.185, de 6 de novembro de 2015</b>. Institui o Programa de Combate à Intimidação Sistemática (Bullying). Brasília: Presidência da República, 2015. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13185.htm. " + AC,
 "BRASIL. <b>Lei nº 13.277, de 29 de abril de 2016</b>. Institui o dia 7 de abril como o Dia Nacional de Combate ao Bullying e à Violência na Escola. Brasília: Presidência da República, 2016. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2016/lei/l13277.htm. " + AC,
 "BRASIL. <b>Lei nº 14.532, de 11 de janeiro de 2023</b>. Tipifica como crime de racismo a injúria racial. Brasília: Presidência da República, 2023. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14532.htm. " + AC,
 "BRASIL. <b>Lei nº 14.811, de 12 de janeiro de 2024</b>. Institui medidas de proteção à criança e ao adolescente contra a violência nos estabelecimentos educacionais e tipifica os crimes de bullying e cyberbullying. Brasília: Presidência da República, 2024. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/lei/l14811.htm. " + AC,
 "BRASIL. <b>Lei nº 15.211, de 17 de setembro de 2025</b>. Estatuto Digital da Criança e do Adolescente (ECA Digital). Brasília: Presidência da República, 2025. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm. " + AC,
 "BRASIL. Tribunal Superior Eleitoral. <b>Resolução nº 23.732, de 27 de fevereiro de 2024</b>. Altera a Res.-TSE nº 23.610/2019, que dispõe sobre a propaganda eleitoral. Brasília: TSE, 2024. Disponível em: https://www.tse.jus.br/legislacao/compilada/res/2024/resolucao-no-23-732-de-27-de-fevereiro-de-2024. " + AC,
]
WORKS = [
 "ABNT. <b>NBR 6023</b>: informação e documentação: referências: elaboração. Rio de Janeiro: ABNT, 2018.",
 "CALABRE, Lia. <b>A era do rádio</b>. Rio de Janeiro: Jorge Zahar, 2002.",
 "CAMINHA, Pero Vaz de. <b>Carta a El-Rei D. Manuel</b>. Porto Seguro, 1 maio 1500.",
 "HUFF, Darrell. <b>How to lie with statistics</b>. New York: W. W. Norton, 1954.",
 "NIGHTINGALE, Florence. <b>Notes on matters affecting the health, efficiency, and hospital administration of the British Army</b>. London: Harrison and Sons, 1858.",
 "PLAYFAIR, William. <b>The commercial and political atlas</b>. London: J. Debrett, 1786.",
 "BABBAGE, Charles. <b>Passages from the life of a philosopher</b>. London: Longman, Green, Longman, Roberts &amp; Green, 1864.",
 "BOOLE, George. <b>An investigation of the laws of thought</b>. London: Walton and Maberly, 1854.",
 "DARWIN, Charles. <b>On the origin of species by means of natural selection</b>. London: John Murray, 1859.",
 "DOYLE, Arthur Conan. <b>The coming of the fairies</b>. London: Hodder &amp; Stoughton, 1922.",
 "GILES, Jim. Internet encyclopaedias go head to head. <b>Nature</b>, v. 438, p. 900-901, 2005.",
 "HALL, Evelyn Beatrice [TALLENTYRE, S. G.]. <b>The friends of Voltaire</b>. London: Smith, Elder &amp; Co., 1906.",
 "IBGE. <b>Pesquisa Nacional de Saúde do Escolar (PeNSE) 2019</b>. Rio de Janeiro: IBGE, 2021.",
 "WINEBURG, Sam; McGREW, Sarah. Lateral reading and the nature of expertise: reading less and learning more when evaluating digital information. <b>Teachers College Record</b>, v. 121, n. 11, 2019.",
 "WINEBURG, Sam <i>et al</i>. Lateral reading on the open Internet: a district-wide field study in high school government classes. <b>Journal of Educational Psychology</b>, v. 114, n. 5, p. 893-909, 2022.",
]
NEWS = [
 "CBC NEWS. Bullied student tickled pink by schoolmates' T-shirt campaign. <b>CBC News</b>, Toronto, 19 set. 2007. Disponível em: https://www.cbc.ca/news/canada/bullied-student-tickled-pink-by-schoolmates-t-shirt-campaign-1.682221. " + AC,
 "FIRST SOUNDS. Phonautograms. <b>FirstSounds.org</b>, 2008. Disponível em: http://www.firstsounds.org. " + AC,
 "PINK SHIRT DAY. About Pink Shirt Day. <b>Pink Shirt Day</b>, Vancouver. Disponível em: https://www.pinkshirtday.ca. " + AC,
 "STANFORD HISTORY EDUCATION GROUP. <b>Evaluating information</b>: the cornerstone of civic online reasoning. Stanford: Stanford University, 2016. Disponível em: https://purl.stanford.edu/fv751yt5934. " + AC,
 "STANFORD HISTORY EDUCATION GROUP. <b>Students' civic online reasoning</b>: a national portrait. Stanford: Stanford University, 2019. Disponível em: https://purl.stanford.edu/gf151tb4868. " + AC,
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
