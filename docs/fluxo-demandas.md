# Como uma mudança de um lado vira aviso do outro

Tudo passa por **uma única planilha do Google** (a aba Pendencias). O app não guarda uma cópia separada: o que a secretaria grava, o professor lê dali, e vice-versa.

```
Secretaria / Coordenação                 Planilha (aba Pendencias)                 Professor
------------------------                 -------------------------                 ---------
Lança, importa ou digita  ───────────►   linha nova (Criada em = agora)  ───────►  vê em "Minhas pendências"
                                                     │                             (na hora, ao abrir o app)
                                                     ▼
                                         Agendador (a cada 5 min e logo
                                         depois de cada ação no app):
                                         compara com o histórico _Envios
                                                     │
                                                     ▼
                                         dentro da janela 07:00-18:00,       ───►  celular: "Nova demanda: ..."
                                         dia útil, sem feriado?                     + resumo diário + alerta de prazo

Recebe "Fulano marcou como     ◄──────   Sinalizada = TRUE,          ◄─────────   toca em "Já entreguei"
entregue" e confirma no painel           Sinalizada em = agora
                │
                └──────────────────────► Concluída = TRUE  ──────────────────────►  celular: "Entrega confirmada"
```

## As peças

| Peça | Onde fica | O que faz |
|---|---|---|
| Aba **Pendencias** | Planilha do Google | Uma linha por demanda e por pessoa. É a fonte única. |
| Aba **_Envios** | Planilha do Google (oculta) | Histórico de avisos. Uma chave por demanda e tipo de aviso garante que ninguém recebe o mesmo aviso duas vezes. |
| Aba **_Inscricoes** | Planilha do Google (oculta) | Os aparelhos (celular, computador) em que cada pessoa ligou as notificações. |
| **Agendador** | `/api/cron/notificacoes`, chamado a cada 5 minutos | Completa linhas digitadas na planilha, decide quais avisos podem sair agora e envia. |
| **Disparo imediato** | Ações do app (lançar, importar, entregar, confirmar) | Roda o agendador logo depois da ação, sem esperar os 5 minutos. |
| **Regras de horário** | Aba Config | Janela permitida, dias úteis, feriados (todos), recesso e férias (professores). Fora disso o aviso espera a próxima janela. |

## Os avisos

| Quando | Quem recebe | Texto |
|---|---|---|
| Demanda nova (app, importação ou planilha) | Professor | "Nova demanda: Lançar notas (até 15/03)" |
| Todo dia útil às 07:30 | Professor com demandas abertas | "Você tem 3 pendências abertas" |
| 3 dias, 1 dia e no dia do prazo, às 13:00 | Professor | "1 pendência vence hoje" |
| Professor marca "Já entreguei" | Quem lançou (ou a secretaria, se veio da planilha) | "Ana Ribeiro marcou como entregue" |
| Coordenação ou secretaria confirma | Professor | "Entrega confirmada: Lançar notas" |

Avisos de acontecimento (os três de cima) valem por 7 dias: se o app ficar desligado mais que isso, não sai aviso velho.
