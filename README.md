# Double Eight Launcher (HH)

Launcher de Minecraft Java Edition feito para testar mods. Ele baixa o jogo direto dos
servidores oficiais da Mojang, instala o Fabric Loader e entra com a sua conta Microsoft.
Cada instância tem a própria pasta `mods`, então dá para separar ambientes de teste.

Precisa ter o Minecraft Java Edition comprado na conta Microsoft usada no login.

## O que ele faz

- Lista todas as versões oficiais (releases, snapshots, alpha e beta).
- Baixa client, bibliotecas, nativos e assets, conferindo o SHA-1 de cada arquivo.
- Baixa sozinho o Java certo para cada versão (Java 8, 17, 21 ou 25), usando os pacotes
  que a própria Mojang distribui.
- Instala o Fabric Loader e carrega os `.jar` da pasta `mods` da instância.
- Login Microsoft com código de dispositivo, com renovação automática do token.
- Interface gráfica (botão JOGAR, pasta de mods, log) e linha de comando.

Testado com Minecraft 26.3 + Fabric 0.19.5 + Fabric API e com Minecraft 1.8.9 vanilla.

## Jeito mais fácil: DoubleEightLauncher.exe (Windows)

1. Baixe `DoubleEightLauncher.exe` na release **Double Eight Launcher (HH) (última versão)** do repositório
   (página *Releases* do GitHub). O executável é gerado automaticamente a cada push.
2. Dê dois cliques. Não precisa instalar Python, Java nem ter permissão de administrador:
   tudo fica na sua pasta de usuário.
3. Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações >
   Executar assim mesmo** (o aviso aparece porque o executável não tem assinatura digital paga).

Na tela inicial aparecem a temperatura de Canoas e Teresina e as últimas notícias de games, com
imagem (IGN Brasil, Eurogamer PT, GameBlast e Minecraft.net). Ofertas, links de afiliados e
galerias de fotos são filtrados. Clique numa notícia para abrir no navegador.

A tela começa no **modo simples**: só as notícias, o campo do nome e o botão verde. Marque
**Modo desenvolvedor** (canto de cima) para ver instâncias, login Microsoft e as ferramentas do mod.

**Entre sem ter trabalho**: escreva um nome (3 a 16 letras, números ou _) e clique no botão verde.
O launcher abre o Minecraft 26.3 de teste, com o seu mod, usando esse nome. É o modo de
desenvolvimento do Fabric: serve para mundos locais e LAN, não para servidores oficiais.

Botões da linha **Meu mod** (modo desenvolvedor):

- **Gerar .jar**: compila o mod.
- **Instalar na instância**: compila e copia o `.jar` para a instância selecionada.
- **Abrir código**: abre a pasta do projeto (`Documentos\DoubleEight\meu-mod`).

Na primeira vez são baixados um JDK 25 portátil, o Gradle e o Minecraft (alguns minutos).

## Mandar para um amigo

É só mandar o `DoubleEightLauncher.exe`. Ele não precisa de instalação nem de administrador, e
**não mexe na pasta `.minecraft`** nem no launcher oficial de quem recebe. Tudo fica em pastas
próprias:

| Pasta | O que tem |
| --- | --- |
| `%APPDATA%\.doubleeight` | jogo baixado, Java, instâncias, configurações e o Gradle do launcher |
| `Documentos\DoubleEight\meu-mod` | projeto do mod (código, JDK portátil em `.jdk` e mundos de teste em `run`) |

Para quem já programa: o launcher usa um Gradle próprio (`%APPDATA%\.doubleeight\gradle`), então
não altera nem lê o `~/.gradle` da pessoa, e o JDK fica dentro do projeto. Para apagar tudo, feche
o launcher e exclua as duas pastas acima.

## Requisitos (para rodar pelo código-fonte)

- Python 3.9 ou mais novo. No Windows, o instalador do python.org já inclui o tkinter
  usado pela interface. No Linux pode ser preciso instalar `python3-tk`.
- Nada mais: o Java é baixado automaticamente.

## Como abrir

Windows: dê dois cliques em `DoubleEightLauncher.bat`.

Linux/macOS:

```sh
./doubleeight.sh
```

Ou direto pelo Python: `python -m brightlauncher` (sem argumentos abre a interface).

## Configurando o login Microsoft (uma vez só)

A Microsoft exige que todo launcher tenha um "Client ID" registrado no Azure. É grátis:

1. Entre em <https://portal.azure.com> e abra **Microsoft Entra ID > App registrations > New registration**.
2. Em *Supported account types*, escolha **Personal Microsoft accounts only**.
3. Depois de criar, vá em **Authentication** e ative **Allow public client flows**.
4. Copie o **Application (client) ID** e salve no launcher:

   ```sh
   python -m brightlauncher config client_id SEU-CLIENT-ID
   ```

5. Apps novos precisam ser liberados pela Mojang para usar a API do Minecraft. Peça pelo
   formulário <https://aka.ms/mce-reviewappid>. Enquanto não for aprovado, o login para com
   a mensagem "A Mojang recusou o Client ID".

Depois disso: `python -m brightlauncher login` (ou o botão **Entrar com Microsoft**). O
launcher mostra um código, abre o navegador e você confirma com a sua conta.

## Testando um mod

```sh
python -m brightlauncher create meus-mods --version 26.3 --memory 4096
python -m brightlauncher list            # mostra a pasta e quantos mods tem
# copie o .jar do seu mod (e o Fabric API, se ele depender) para
#   <pasta do launcher>/instances/meus-mods/minecraft/mods/
python -m brightlauncher play meus-mods
```

Na interface: **Nova** cria a instância, **Pasta de mods** abre a pasta, **JOGAR** inicia.
Logs ficam em `instances/<nome>/logs/launcher.log` e os do jogo em
`instances/<nome>/minecraft/logs/`. Crashes vão para `minecraft/crash-reports/`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `versions [--snapshots] [--old]` | lista versões do jogo |
| `loaders <versão>` | lista versões do Fabric Loader |
| `create <nome> [--version V] [--loader fabric\|vanilla] [--memory MB]` | cria instância |
| `list` | lista instâncias |
| `install <nome> [--verify]` | só baixa os arquivos |
| `play <nome> [--dry-run]` | abre o jogo (`--dry-run` mostra o comando) |
| `login` / `logout` / `accounts` | contas Microsoft |
| `config <chave> [valor]` | lê ou grava configuração |
| `gui` | interface gráfica |

## Onde ficam os arquivos

- Windows: `%APPDATA%\.doubleeight`
- Linux/macOS: `~/.doubleeight`
- Para mudar: variável de ambiente `BRIGHT_HOME`.

`accounts.json` guarda o token de renovação da sua conta. Não compartilhe esse arquivo.

## Estrutura do código

| Arquivo | Responsabilidade |
| --- | --- |
| `brightlauncher/versions.py` | manifesto da Mojang e herança de JSONs (`inheritsFrom`) |
| `brightlauncher/install.py` | client, bibliotecas, nativos, assets e config de log |
| `brightlauncher/java.py` | Java oficial da Mojang por versão |
| `brightlauncher/fabric.py` | perfil do Fabric Loader |
| `brightlauncher/auth.py` | Microsoft > Xbox Live > XSTS > Minecraft |
| `brightlauncher/launch.py` | regras, argumentos e execução |
| `brightlauncher/gui.py` | interface tkinter |
| `brightlauncher/devtools.py` | botões do projeto de mod (Gradle com JDK portátil) |
| `meu-mod/` | projeto Fabric do mod (veja `meu-mod/README.md`) |
| `.github/workflows/build-exe.yml` | gera o `DoubleEightLauncher.exe` no GitHub Actions |
