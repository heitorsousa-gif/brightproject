# Guia da planilha

Tudo o que aparece no app vem desta planilha. Cada aba tem uma linha de cabeçalho (não mude os nomes das colunas). Linhas em branco são ignoradas. As mudanças aparecem no app em até 30 segundos.

Datas no formato **dd/mm/aaaa**. Horários no formato **07:30**. Dias da semana por extenso ou abreviados (Segunda, Seg, terça-feira...).

## Pessoas

Quem pode usar o app e com qual perfil.

| Coluna | Exemplo | Observação |
|---|---|---|
| Email | ana.ribeiro@brightbee.com.br | Conta institucional |
| Nome | Ana Ribeiro | |
| Perfil | professor | `professor`, `funcionario`, `coordenacao`, `secretaria` ou `admin`. Coordenação, secretaria e admin veem o painel de pendências |
| Segmento | MYP | PYP, MYP, DP ou Administrativo |
| Grupos | Matemática; MYP; G6 | Separados por ponto e vírgula. Servem para lançar pendências para um grupo |
| Ativo | ☑ | Desmarque para tirar o acesso sem apagar a linha |
| Setor | Coordenação pedagógica | Agrupa a pessoa na tela Colaboradores. Vazio usa o segmento |
| Cargo | Coordenadora do MYP | |
| Ramal | 214 | |
| Telefone | (11) 90000-0001 | Opcional |
| Mostrar telefone | ☑ | Só marque com autorização da pessoa (LGPD). Desmarcado, o telefone não sai da planilha |

A tela **Colaboradores** usa estas colunas para montar o diretório por setor, com busca, e-mail, ramal e, quando autorizado, telefone e WhatsApp. A ordem dos setores segue a ordem em que aparecem na aba.

## Pendencias (demandas)

Uma linha por pessoa. Três jeitos de lançar, todos caem nesta aba:

1. **Pelo app**, em Demandas > Nova demanda (para uma pessoa, um grupo ou todos).
2. **Importando** uma lista ou tabela de uma planilha ou documento (Demandas > Importar). Aceita colar ou enviar .xlsx, .csv ou .docx.
3. **Direto aqui na planilha.** Basta escrever Email (ou um nome ou grupo, como "Ana Ribeiro" ou "Professores MYP"), Título e Prazo e deixar ID em branco. Em até 5 minutos o app completa ID, data e autor, cria uma linha para cada pessoa do grupo e avisa os professores.

| Coluna | Observação |
|---|---|
| ID | Preenchido pelo app. Se for lançar direto na planilha, invente um código único (ex.: P100) |
| Email | De quem é a pendência |
| Título, Descrição | |
| Prazo | dd/mm/aaaa |
| Criada por, Criada em | Preenchidos pelo app |
| Sinalizada | O professor marcou "Já entreguei" |
| Sinalizada em | Preenchido pelo app (serve para avisar quem lançou) |
| Concluída | A coordenação confirmou. Pendências concluídas ou sinalizadas param de gerar avisos |
| Concluída em | Preenchido pelo app |

## Horarios

Uma linha por aula ou compromisso fixo da semana.

| Coluna | Exemplo |
|---|---|
| Email | ana.ribeiro@brightbee.com.br |
| Dia | Segunda |
| Início, Fim | 07:30, 08:20 |
| Tipo | Aula, Planejamento, Reunião, Plantão, Intervalo ou Outro |
| Atividade | Matemática |
| Turma | G6A |
| Sala | Sala 21 |

Se a planilha de horários de 2027 tiver outro formato (por exemplo uma grade por turma), dá para adaptar a importação: basta enviar um modelo.

## Ponto

Uma linha por pessoa e dia da semana. Deixe em branco as marcações que a pessoa não faz.

| Coluna | Exemplo |
|---|---|
| Email | gustavo.rocha@brightbee.com.br |
| Dia | Segunda |
| Entrada | 06:45 |
| Saída intervalo | 11:00 |
| Volta intervalo | 12:00 |
| Saída | 15:45 |

## Calendario

| Coluna | Exemplo | Observação |
|---|---|---|
| Data | 08/02/2027 | |
| Data fim | 09/02/2027 | Só para eventos de mais de um dia |
| Evento | Carnaval | |
| Tipo | Recesso | **Feriado** silencia avisos de todos. **Recesso** e **Férias** silenciam os professores. Os demais tipos (Reunião, Avaliação, Conselho, Evento, Início/Fim de período, Outro) só aparecem no calendário |
| Segmento | Todos | Todos, PYP, MYP ou DP. Um recesso só do PYP não afeta o MYP |
| Observação | Ponto facultativo | |

## Curriculo

Materiais do colégio que aparecem na tela Currículo.

| Coluna | Exemplo |
|---|---|
| Programa | PYP, MYP, DP ou BNCC |
| Série | G2 (vazio = vale para todas) |
| Área | How the world works / Mathematics |
| Título | Forces around us |
| Descrição | |
| Link | Link do Drive para o planner |

## Plataformas

Os atalhos da tela Plataformas. A ordem das linhas é a ordem em que aparecem.

| Coluna | Exemplo | Observação |
|---|---|---|
| Nome | Toddle | |
| Descrição | Planejamento das unidades IB | Uma frase curta |
| Link | https://web.toddleapp.com/ | Endereço completo do site |
| Categoria | Planejamento e IB | As plataformas são agrupadas por categoria |
| Para quem | PYP; MYP; DP | Todos, ou segmentos, grupos ou perfis separados por ponto e vírgula. Coordenação e secretaria sempre veem todas |
| Destaque | ☑ | Aparece nos atalhos da tela inicial (até 8) |
| Ativo | ☑ | Desmarque para esconder sem apagar a linha |

## SCOPE (ScopePlanos, ScopeUnidades, ScopeAulas)

Estas três abas são preenchidas pelo próprio app quando o professor monta o SCOPE. O caminho normal é a tela SCOPE.

- **ScopePlanos:** um SCOPE por professor, disciplina e série (turma de referência para as datas, ano, eixos, grupo MYP, componentes BNCC, período e status).
- **ScopeAulas:** uma linha por aula preenchida, com os mesmos campos da planilha do colégio: unidade, aulas, conteúdo, tipo de avaliação (Formative ou Summative), avaliação, recursos, proposta interdisciplinar, BNCC, critérios e ATL.
- **ScopeUnidades:** unidades opcionais com os elementos do IB (MYP: key concept, related concepts, global context, statement of inquiry, critérios; PYP: transdisciplinary theme, central idea, key concepts, lines of inquiry, learner profile; DP: TOK e CAS), ATL e BNCC.

O SCOPE começa vazio. As datas das aulas saem da aba **Horarios** (a disciplina e a turma precisam estar escritas igual) e da aba **Calendario**: feriado, recesso e férias tiram a aula.

## Config

| Chave | Padrão | O que faz |
|---|---|---|
| janela_inicio | 07:00 | Nenhum aviso de pendência antes deste horário |
| janela_fim | 18:00 | Nenhum aviso de pendência depois deste horário |
| dias_envio | seg; ter; qua; qui; sex | Dias em que o resumo e os alertas podem sair |
| hora_resumo | 07:30 | Resumo diário das pendências abertas |
| hora_alerta_prazo | 13:00 | Alerta de prazo próximo |
| dias_alerta_prazo | 3; 1; 0 | Quantos dias antes do prazo o alerta sai (0 = no dia) |
| ponto_antecedencia_min | 10 | Minutos de antecedência do lembrete de ponto |
| ano_letivo_inicio | 01/02/2027 | Primeiro dia de aula, usado como padrão no SCOPE |
| ano_letivo_fim | 10/12/2027 | Último dia de aula, usado como padrão no SCOPE |
| ponto_marcacoes | entrada | Quais marcações geram lembrete: entrada; saída intervalo; volta intervalo; saída. Vazio desliga |

## Abas ocultas

`_Inscricoes` (aparelhos com notificação ligada) e `_Envios` (histórico dos avisos, guardado por 60 dias) são usadas pelo app. Não precisa mexer.
