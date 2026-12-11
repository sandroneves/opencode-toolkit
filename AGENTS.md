# Project agent instructions

## Delivery format

After completing the user's overall request in this repository, end the final response with these four sections in the language of the conversation.
Do not use this delivery template for intermediate progress updates, delegated subtasks, or checkpoints while the overall request is still underway. Keep those updates minimal and omit commit title/description until the overall request is complete. An explicit user instruction to defer or omit a section takes precedence over this template.
Put the content of each section in its own fenced code block so it has a separate copy button:

1. **O que foi feito** — concise outcome and relevant changed paths.
2. **Testes e casos de teste** — tests or checks actually run, exact commands, outcomes, and exit status. Include important
   behavioral cases covered. If no tests apply or none were run, say so and explain briefly.
3. **Título do commit** — follow the commit-state rules below.
4. **Descrição do commit** — follow the commit-state rules below.

### Copy-block line wrapping

- Do not insert manual line breaks just to fit the width of a code block. Let
  OpenCode wrap long lines automatically when **Settings → General → Timeline →
  Wrap code blocks** is enabled.
- Keep separate bullets or test commands on separate lines, but let prose wrap
  naturally within each item.
- Keep a Git commit title on one line, as required by the commit format.
- Format a substantive commit description as a short paragraph or bullets;
  do not hard-wrap the text to a fixed character count.

Use a short, accurate placeholder such as `Não se aplica — nenhuma alteração de arquivo.` when a section does not apply.
Do not omit a section merely because its value is not applicable.

### Commit-state rules

- If task changes are still uncommitted, label the title and description as **suggestions, not yet committed**. Keep the
  copyable code blocks themselves to only the proposed title or body.
- If the user says a commit is done, inspect Git and report the **actual** commit hash, title, and body. Do not offer the
  same title/body as if the commit were still pending. Distinguish committed from pushed; never infer a push.
- If the actual commit has no body, state that no description was recorded. Do not invent one or amend the commit unless
  the user explicitly asks.
- If there are no version-controlled changes or a commit is not relevant, mark both commit fields not applicable and
  briefly explain why.
- When discussing an existing commit, show its actual title/body. When proposing a new commit, label that state outside
  the copyable block so the block stays ready to paste.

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
