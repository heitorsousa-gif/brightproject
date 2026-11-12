# Bright Bee Escola

App web (instalável no celular) para os professores e a equipe do colégio, com login pela conta institucional `@brightbee.com.br`.

| Tela | O que faz |
|---|---|
| **Início** | Resumo do dia: pendências, aulas de hoje, horários de ponto e próximos eventos |
| **Pendências** | O professor vê o que precisa entregar e marca "Já entreguei" |
| **Coordenação** | Painel para coordenação/secretaria lançar pendências (para uma pessoa, um segmento ou todos) e confirmar entregas |
| **Minha semana** | Aulas, planejamento, reuniões e plantões. A coordenação pode ver a semana de qualquer professor |
| **Ponto** | Jornada de cada pessoa e lembrete antes do horário de registro |
| **SCOPE** | Planejamento anual aula a aula: as datas vêm da grade e do calendário, o professor preenche cada aula com os campos da planilha do colégio, o app sugere BNCC (certa para cada disciplina e etapa) e elementos do PYP, MYP ou DP, e gera a planilha no padrão |
| **Calendário** | Calendário escolar mantido pela secretaria, com filtro por segmento |
| **Currículo** | Referência do PYP, MYP e DP, materiais do colégio e busca na BNCC completa (1.580 aprendizagens) |
| **Plataformas** | Atalhos para todas as ferramentas do colégio (reserva de Chromebooks, Toddle, Teachy, Wayground, Google...), mantidos pela secretaria na planilha |
| **Colaboradores** | Diretório da equipe por setor, com busca, e-mail, ramal e telefone (quando a pessoa autoriza) |
| **Avisos** | Liga as notificações no aparelho e mostra o histórico de avisos |

## Como funciona

- **Os dados ficam numa planilha do Google.** A secretaria e a coordenação editam a planilha como sempre (caixas de seleção, listas suspensas) e o app lê de lá. O que é feito no app também é gravado na planilha. Veja o [guia da planilha](docs/planilha.md).
- **As notificações são push nativas** (Web Push), sem depender de e-mail, Google Chat ou WhatsApp. Funcionam no Android, no computador e no iPhone (no iPhone, depois de adicionar o app à Tela de Início).
- **Janela de envio:** resumo e alertas de pendência só saem em dias úteis, entre 07:00 e 18:00 (configurável na aba `Config`). Feriados silenciam todo mundo; recesso e férias silenciam os professores. O lembrete de ponto acompanha a jornada de cada pessoa. Vale validar a janela com o RH/jurídico e com a convenção coletiva dos professores.

## Rodar no computador

Precisa de Node.js 20 ou mais novo.

```bash
npm install
```

```bash
cp .env.example .env.local
```

No `.env.local`, preencha `AUTH_SECRET` (gere com `npx auth secret`) e deixe `AUTH_LOGIN_DEMO=true`. Para testar notificações, gere as chaves:

```bash
npm run vapid
```

e copie para `NEXT_PUBLIC_VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`.

```bash
npm run dev
```

Abra http://localhost:3000 e entre como qualquer pessoa da lista de demonstração. Sem `GOOGLE_SHEETS_ID`, o app usa a planilha de exemplo (`data/exemplo/*.csv`), e as alterações ficam em `.data/planilha.json`. Para voltar ao estado inicial, apague a pasta `.data`.

Para disparar uma rodada de notificações na mão (com `CRON_SECRET` definido):

```bash
CRON_SECRET=... npm run notificacoes:agora
```

Testes:

```bash
npm test
```

## Ligar o Google Workspace (quando o acesso estiver liberado)

1. **Projeto no Google Cloud**, dentro da organização brightbee.com.br.
2. **Tela de consentimento OAuth** com tipo de usuário **Interno**. Assim só contas do domínio conseguem entrar.
3. **Credencial OAuth** do tipo "Aplicativo da Web", com a URI de redirecionamento `https://SEU-ENDERECO/api/auth/callback/google`. Copie para `AUTH_GOOGLE_ID` e `AUTH_GOOGLE_SECRET`.
4. **Ative a Google Sheets API** e crie uma **conta de serviço**. Baixe a chave JSON e coloque em `GOOGLE_SERVICE_ACCOUNT_JSON` (texto ou base64).
5. **Crie uma planilha vazia**, compartilhe com o e-mail da conta de serviço como Editor e coloque o ID dela (o trecho entre `/d/` e `/edit` no link) em `GOOGLE_SHEETS_ID`.
6. Monte as abas com cabeçalhos, caixas de seleção e listas suspensas:

   ```bash
   node --env-file=.env.local scripts/montar-planilha.mjs --sem-exemplos
   ```

7. Desligue o modo demonstração: `AUTH_LOGIN_DEMO=false`.

O login confere no servidor que a conta é verificada e que o Google informou o domínio `brightbee.com.br`. O perfil (professor, coordenação, secretaria...) vem da aba `Pessoas` a cada acesso.

## Publicar

O site de Chromebooks do colégio já está no Netlify, então o caminho mais simples é o mesmo:

1. Conecte este repositório no Netlify (ele reconhece o Next.js sozinho).
2. Cadastre as variáveis do `.env.example` em Site settings, Environment variables.
3. A função `netlify/functions/agendador.mts` roda a cada 5 minutos e chama `/api/cron/notificacoes` com o `CRON_SECRET`.

Também funciona no Google Cloud Run (com o Cloud Scheduler chamando `/api/cron/notificacoes` a cada 5 minutos, com o cabeçalho `Authorization: Bearer <CRON_SECRET>`) ou em qualquer servidor Node.

## Estrutura

```
src/app/(app)/        telas autenticadas (início, pendências, coordenação, agenda, ...)
src/app/api/          login, inscrição de push, teste de push e agendador
src/lib/data/         acesso à planilha (local ou Google Sheets)
src/lib/notificacoes/ quem recebe o quê e quando (planejador.ts), envio do push
src/lib/curriculo/    séries K1 a G12, elementos do IB e busca na BNCC
data/exemplo/         planilha de exemplo, uma aba por arquivo CSV
data/bncc.json        BNCC gerada por scripts/importar-bncc.mjs
tests/                testes do planejador de notificações e da leitura da planilha
```

## Créditos

Dados da BNCC: [bncc.dev](https://github.com/bncc-dev/bncc-dados) (mantido pela Profy), licença CC BY 4.0. Texto oficial da BNCC (MEC, 2018). Os nomes dos elementos do IB são usados só como referência; os guias oficiais ficam no Programme Resource Centre.
