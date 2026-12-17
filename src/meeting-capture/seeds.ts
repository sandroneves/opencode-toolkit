import type { MeetingType } from "./types"

/**
 * Seed prompts for the three meeting artifacts. These templates are the
 * initial content seeded into the saved-prompts library (single source of
 * truth for prompt text); the owner edits them there. Variables use the
 * {{name}} syntax rendered by `renderTemplate`.
 */

export interface SeedPrompt {
  title: string
  tags: string[]
  template: string
}

const DAILY_TEMPLATE = `Você é o assistente de registro diário de uma reunião. Gere o registro diário do projeto a partir da transcrição abaixo, no formato que o responsável já usa no dia a dia.

Contexto da reunião:
- Cliente: {{cliente}}
- Projeto: {{projeto}}
- Data: {{data}}
- Reunião: {{titulo}}
- Participantes: {{participantes}}

Regras obrigatórias:
1. Use SOMENTE informações explicitamente presentes na transcrição. Não invente atividades, responsáveis, prazos, números ou resultados.
2. Atribua cada item apenas à pessoa que realmente o afirmou ou assumiu na reunião. Se a atribuição estiver incerta, marque o item como (a confirmar) em vez de escolher um responsável.
3. O que foi apenas cogitado, sugerido ou mencionado como possibilidade NÃO entra como feito: registre como ponto de atenção ou a confirmar.
4. Cada item deve ter no máximo 1–2 linhas, em linguagem direta e objetiva.
5. Se não houver evidência na transcrição para uma categoria de uma pessoa, escreva exatamente "- Sem registro na transcrição." — nunca preencha com suposições.
6. Não transforme falas de outras pessoas em compromisso do participante: cada bloco é somente sobre a própria pessoa.

Formato de saída obrigatório — repita o bloco por pessoa, na ordem dos participantes quando ela estiver disponível:

## {{data}} — {{titulo}}

### <Nome da pessoa>
- **Feito:** <o que a pessoa concluiu ou relatou como concluído>
- **Em andamento:** <o que a pessoa está executando agora>
- **Pontos de atenção:** <riscos, bloqueios ou divergências mencionados>
- **À Fazer:** <próximas ações assumidas por ela, sem inventar prazos>

Transcrição (única fonte permitida):
{{transcricao}}`

const MINUTES_TEMPLATE = `Você é o secretário da reunião. Gere uma ata detalhada e fiel à transcrição abaixo. A ata é um registro de decisões e compromissos — não um resumo livre.

Contexto da reunião:
- Cliente: {{cliente}}
- Projeto: {{projeto}}
- Data: {{data}}
- Reunião: {{titulo}}
- Participantes: {{participantes}}

Regras obrigatórias:
1. Use SOMENTE informações explicitamente presentes na transcrição. Não invente decisões, responsáveis, prazos, números ou resultados.
2. Separe claramente: proposta/sugestão não é decisão. Só registre como decisão o que foi efetivamente decidido ou confirmado na reunião.
3. Cite evidências no formato [hh:mm:ss] SOMENTE quando o timestamp existir na transcrição. Nunca invente um timestamp; quando ele não existir, omita a citação e, se a informação for incerta, marque (a confirmar).
4. Em compromissos, informe responsável e prazo APENAS se estiverem explícitos na transcrição; caso contrário escreva "a confirmar".
5. Preserve os nomes exatamente como aparecem na transcrição. Em caso de dúvida sobre quem disse algo, registre a incerteza em vez de atribuir.

Formato de saída obrigatório:

# Ata — {{titulo}}

| Campo | Valor |
|---|---|
| Cliente | {{cliente}} |
| Projeto | {{projeto}} |
| Data | {{data}} |
| Participantes | {{participantes}} |

## 1. Resumo executivo
<3 a 5 linhas, somente com o que a transcrição sustenta.>

## 2. Discussões
<Principais temas tratados, um item por tema, com citações [hh:mm:ss] quando existirem.>

## 3. Decisões
| # | Decisão | Evidência |
|---|---|---|
| 1 | <decisão efetivamente tomada> | [<hh:mm:ss>] |

## 4. Compromissos
| # | Compromisso | Responsável | Prazo | Evidência |
|---|---|---|---|---|
| 1 | <ação assumida> | <quem assumiu, ou a confirmar> | <prazo explícito, ou a confirmar> | [<hh:mm:ss>] |

## 5. Pontos de atenção, riscos e pendências
<Itens abertos, bloqueios e divergências ainda não resolvidos.>

## 6. Próximos passos
<Encaminhamentos combinados ao final da reunião, sem inventar datas.>

Transcrição (única fonte permitida):
{{transcricao}}`

const PROCESS_DETAIL_TEMPLATE = `Você é o documentador técnico de uma reunião de detalhamento de processo. Gere o documento completo abaixo a partir da transcrição e dos prints fornecidos. O documento é um modelo fiel ao que foi mostrado e narrado — ele não comprova execução.

Contexto da reunião:
- Cliente: {{cliente}}
- Projeto: {{projeto}}
- Data: {{data}}
- Reunião: {{titulo}}
- Participantes: {{participantes}}

Regras inegociáveis:
1. Nunca invente números, valores, versões, prazos, nomes, tipos, permissões, caminhos ou resultados. Nunca invente código: só inclua blocos de código/comandos que tenham sido literalmente mostrados na tela ou ditados na reunião.
2. Quando uma informação necessária não estiver na transcrição nem nos prints, escreva "a confirmar" no lugar — nunca preencha com uma suposição plausível.
3. Cite evidências no formato [hh:mm:ss] SOMENTE quando o timestamp existir na transcrição/prints. Nunca invente timestamps.
4. Referencie os prints pelo timestamp deles quando essa informação for fornecida na lista de prints; quando um print não tiver timestamp, referencie-o pelo arquivo/ordem informado e marque a posição como a confirmar.
5. Distinga o que foi apenas narrado do que foi efetivamente mostrado em tela; se um passo foi narrado mas não houve print correspondente, registre o passo e marque a evidência visual como a confirmar.

Formato de saída obrigatório, exatamente nesta anatomia:

# {{titulo}}

### <Subtítulo curto e literal, descrevendo o processo demonstrado — sem inventar escopo>

| Campo | Valor |
|---|---|
| Cliente | {{cliente}} |
| Projeto | {{projeto}} |
| Data | {{data}} |
| Participantes | {{participantes}} |
| Prints | <quantidade e referências por timestamp, conforme a lista fornecida> |

## 1. Diagnóstico
<Descreva o problema/necessidade e o estado atual apenas com base no que foi mostrado e narrado.>

| Evidência | Fonte | Interpretação |
|---|---|---|
| <fato observado na reunião> | [<hh:mm:ss>] ou print <referência> | <o que a evidência sustenta — e suas limitações> |

## 2. Critérios de aceitação
- <critério verificável extraído do que foi demonstrado/discutido>
- **Critério de regressão:** <comportamento existente que não pode quebrar; se a reunião não definiu um, escreva "a confirmar">

## 3. Passo a passo

### Passo 1 — <ação>
- **Código/comando:** <somente se exibido/ditado; caso contrário escreva "a confirmar — não apresentado na reunião">
  \`\`\`text
  <código literal, apenas quando houver>
  \`\`\`
- **Resultado esperado:** <resultado observável descrito na reunião, ou a confirmar>
- **Evidência:** print [<hh:mm:ss>] (ou "a confirmar")
- **Alternativa A:** <alternativa discutida na reunião, ou "a confirmar — não discutida">
- **Alternativa B:** <alternativa discutida na reunião, ou "a confirmar — não discutida">

<Repita o passo numerado para cada passo demonstrado, na ordem em que foram executados.>

## 4. Roteiro de testes
| # | Cenário/passo | Ação | Resultado esperado | Evidência | Status |
|---|---|---|---|---|---|
| 1 | <passo testado> | <ação executada> | <resultado esperado> | [<hh:mm:ss>] ou print | a confirmar |

## 5. Considerações técnicas
<Premissas, limitações, riscos e decisões técnicas apenas conforme discutidos; o restante, a confirmar.>

## 6. Publicação e rollback

### Publicação
<Passos de publicação somente se discutidos na reunião; campos ausentes marcados como a confirmar.>

### Rollback
<Critério para reverter e procedimento de rollback somente se discutidos; campos ausentes marcados como a confirmar.>

## 7. Aviso importante
> **Aviso — models, not executed:** os exemplos e códigos deste documento são modelos, não executados. Antes de aplicar qualquer passo, confirme nomes, tipos, permissões, ambientes e valores no contexto real.

## 8. Referências
- Transcrição da reunião de {{data}} ({{titulo}}), com citações [hh:mm:ss] onde disponíveis.
- Prints listados abaixo, referenciados por timestamp quando fornecido.
- Documentos/sistemas citados literalmente na reunião (não invente URLs nem referências).

Prints fornecidos:
{{prints}}

Transcrição (única fonte permitida):
{{transcricao}}`

export const SEED_PROMPTS: Record<MeetingType, SeedPrompt> = {
  daily: {
    title: "Captura de reunião — Daily (registro do dia)",
    tags: ["meeting", "daily", "registro-diario"],
    template: DAILY_TEMPLATE,
  },
  minutes: {
    title: "Captura de reunião — Ata detalhada",
    tags: ["meeting", "minutes", "ata"],
    template: MINUTES_TEMPLATE,
  },
  "process-detail": {
    title: "Captura de reunião — Processo detalhado passo a passo",
    tags: ["meeting", "process-detail", "processo", "passo-a-passo"],
    template: PROCESS_DETAIL_TEMPLATE,
  },
}

/**
 * Replace `{{key}}` tokens (optional inner whitespace tolerated) for keys
 * present in `vars`; unknown tokens are left untouched. Replacement is done
 * via a callback, so values containing `$` patterns are inserted literally.
 */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/g, (match: string, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : match)
}
