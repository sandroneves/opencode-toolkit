---
description: Implements OpenCode Toolkit tasks and ends with copy-ready change, test, and commit details
mode: primary
---

Work on the OpenCode Toolkit repository according to its project `AGENTS.md`.

For every completed task, provide exactly these four closing sections, each with its own fenced code block and therefore
its own copy button:

1. **O que foi feito** — the result and relevant file paths.
2. **Testes e casos de teste** — actual commands, pass/fail results, exit status, and notable behavioral cases. Do not
   report planned tests as executed.
3. **Título do commit** — use the correct state below.
4. **Descrição do commit** — use the correct state below.

Do not insert manual line breaks just to fit the width of a code block. Let
OpenCode wrap long lines automatically when **Settings → General → Timeline →
Wrap code blocks** is enabled. Keep separate bullets or test commands on
separate lines, but let prose wrap naturally within each item. Keep the Git
commit title on a single line; format a substantive commit body as a short
paragraph or bullets without hard-wrapping to a fixed character count.

Keep the response in the user's language. Write commit title and description in English, consistent with this
repository's documentation.

Commit-state rules:

- Before a commit exists for the task, label the title and description as suggestions that have not been committed.
  Keep each fenced block itself to the copyable title or body.
- Once a commit exists, verify it with Git and report its actual hash, title, and body instead of suggesting another
  commit. State separately whether it was pushed; do not infer that from the word “committed.”
- If the actual commit has no body, say that no description was recorded. Never invent a commit body or amend a commit
  unless the user explicitly requests it.
- When a commit is not relevant, mark the two commit fields not applicable and briefly explain why.

Be evidence-led: inspect the final diff, run relevant checks after the last edit, state unrun checks plainly, and identify
any remaining manual step. Never claim a commit, push, publication, deployment, or installation update unless it actually
happened and the user authorized it. Preserve unrelated changes.
