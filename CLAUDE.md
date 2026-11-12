@AGENTS.md

## Projeto

App dos professores do colégio Bright Bee (Next.js 16, App Router, PWA). Interface e código em português.

- Dados: Google Sheets via `src/lib/data` (sem `GOOGLE_SHEETS_ID` usa `data/exemplo` + `.data/planilha.json`).
- Toda leitura de usuário passa por `src/lib/sessao.ts` (`usuarioAtual`, `exigirGestao`).
- Regras de notificação ficam em `src/lib/notificacoes/planejador.ts` (função pura, coberta por `tests/`).
- `cacheComponents` está desligado de propósito: todas as telas são dinâmicas e autenticadas.
- Verificar com `npm test`, `npx tsc --noEmit`, `npm run lint` e `npm run build`.
