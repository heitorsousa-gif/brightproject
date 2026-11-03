"""Traduz a saída técnica (Gradle, Minecraft, downloads) em etapas com porcentagem."""

import re
from typing import NamedTuple, Optional


class Step(NamedTuple):
    percent: int
    message: str


# Padrões em ordem de acontecimento ao rodar "runClient". A porcentagem nunca volta para trás.
_RUN_CLIENT = [
    (r"Baixando JDK", 2, "Baixando o Java 25 (só na primeira vez)"),
    (r"JDK pronto", 10, "Java pronto"),
    (r"Downloading https://services\.gradle\.org", 11, "Baixando a ferramenta de compilação (só na primeira vez)"),
    (r"Starting a Gradle Daemon", 14, "Iniciando a ferramenta de compilação"),
    (r"^> Configure project", 18, "Baixando e preparando o Minecraft (na primeira vez leva alguns minutos)"),
    (r"^Fabric Loom", 20, "Baixando e preparando o Minecraft (na primeira vez leva alguns minutos)"),
    (r"^> Task :processResources", 45, "Preparando os arquivos do mod"),
    (r"^> Task :compileJava", 50, "Compilando o seu mod"),
    (r"^> Task :compileClientJava", 55, "Compilando o seu mod"),
    (r"^> Task :configureLaunch", 58, "Configurando a inicialização"),
    (r"^> Task :downloadAssets", 60, "Baixando sons e texturas do jogo (na primeira vez leva alguns minutos)"),
    (r"^> Task :configureClientLaunch", 78, "Quase lá"),
    (r"^> Task :runClient", 80, "Iniciando o Minecraft"),
    (r"Loading Minecraft .* with Fabric", 84, "Carregando o Minecraft"),
    (r"Loading \d+ mods", 86, "Carregando os mods"),
    (r"Setting user:", 88, "Abrindo a janela do jogo"),
    (r"Backend library", 89, "Abrindo a janela do jogo"),
    (r"Using graphics backend", 90, "Abrindo a janela do jogo"),
    (r"Created window", 92, "Janela aberta, carregando texturas"),
    (r"Reloading ResourceManager", 94, "Carregando texturas"),
    (r"Sound engine started|Error starting SoundSystem", 97, "Carregando sons"),
    (r"Created: .*atlas", 100, "Minecraft aberto!"),
]

_BUILD = [
    (r"Baixando JDK", 2, "Baixando o Java 25 (só na primeira vez)"),
    (r"JDK pronto", 15, "Java pronto"),
    (r"Starting a Gradle Daemon", 20, "Iniciando a ferramenta de compilação"),
    (r"^> Configure project", 25, "Preparando o Minecraft (na primeira vez leva alguns minutos)"),
    (r"^> Task :processResources", 65, "Preparando os arquivos do mod"),
    (r"^> Task :compileJava", 70, "Compilando o seu mod"),
    (r"^> Task :jar", 90, "Gerando o .jar"),
    (r"^BUILD SUCCESSFUL", 100, "Pronto"),
]

_JDK_MB = re.compile(r"^(\d+) / (\d+) MB$")

# Linhas que indicam problema e merecem aparecer também no modo simples
_PROBLEM = re.compile(r"BUILD FAILED|What went wrong|FAILURE:|Exception in thread|crash report", re.I)


class GradleTracker:
    def __init__(self, task: str):
        self.table = [(re.compile(p), pct, msg) for p, pct, msg in (_RUN_CLIENT if task == "runClient" else _BUILD)]
        self.step = Step(0, "Preparando")
        self.finished = False

    def feed(self, line: str) -> Optional[Step]:
        """Retorna a nova etapa se a linha fez o progresso avançar."""
        text = line.strip()
        m = _JDK_MB.match(text)
        if m and int(m.group(2)):
            done, total = int(m.group(1)), int(m.group(2))
            return self._advance(Step(2 + 8 * done // total, f"Baixando o Java 25 ({done} de {total} MB)"))
        for pattern, pct, msg in self.table:
            if pattern.search(text):
                return self._advance(Step(pct, msg))
        return None

    def _advance(self, step: Step) -> Optional[Step]:
        if step.percent < self.step.percent or step == self.step:
            return None
        self.step = step
        self.finished = step.percent >= 100
        return step


_NETWORK = re.compile(r"status code (429|5\d\d)|Could not GET|Connection reset|timed out|UnknownHost", re.I)


def is_network_error(line: str) -> bool:
    return bool(_NETWORK.search(line))


def is_problem(line: str) -> bool:
    return bool(_PROBLEM.search(line))


# Downloads do botão JOGAR: (início %, fim %, mensagem)
_LAUNCH = {
    "Cliente": (0, 5, "Baixando o jogo"),
    "Bibliotecas": (5, 15, "Baixando bibliotecas"),
    "Índice de assets": (15, 16, "Baixando sons e texturas"),
    "Assets": (16, 75, "Baixando sons e texturas"),
    "Config de log": (75, 76, "Preparando"),
    "Java": (76, 95, "Baixando o Java"),
}


def launch_step(label: str, done: int, total: int) -> Step:
    key = "Java" if label.startswith("Java") else label
    start, end, msg = _LAUNCH.get(key, (0, 95, label))
    frac = done / total if total else 1
    detail = f" ({done} de {total})" if total > 1 else ""
    return Step(int(start + (end - start) * frac), msg + detail)
