# Project agent instructions

## Delivery format

After completing a task in this repository, end the response with these four sections in the language of the conversation.
Put the content of each section in its own fenced code block so it has a separate copy button:

1. **O que foi feito** — concise outcome and relevant changed paths.
2. **Testes e casos de teste** — tests or checks actually run, exact commands, outcomes, and exit status. Include important
   behavioral cases covered. If no tests apply or none were run, say so and explain briefly.
3. **Título do commit** — a proposed commit title, not a claim that a commit was created.
4. **Descrição do commit** — a concise proposed commit body, not a claim that a commit was created.

Use a short, accurate placeholder such as `Não se aplica — nenhuma alteração de arquivo.` when a section does not apply.
Do not omit a section merely because its value is not applicable.

## Evidence and safety

- Report only changes present in the working tree and tests/checks actually executed. Never invent results or claim
  visual/runtime verification that did not happen.
- Run relevant validation after the final edits. Include exact command names and distinguish passed, failed, and not run.
- Mention blockers, known limitations, or required manual steps in the relevant section when they affect completion.
- Use the conversation language for the response. Follow the repository's language conventions for commit title and body;
  this repository's documentation is in English.
- Do not commit, push, publish, deploy, or update an installed copy unless the user explicitly asks. A suggested commit
  title or description is not authorization to perform those actions.
- Preserve unrelated working-tree changes and report only what belongs to the task.
