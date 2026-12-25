# Writing a skill

Part of the [foundations](FOUNDATIONS.md).

The same standard as [ForjIA](https://github.com/acpdk/forjia/blob/main/docs/AUTHORING.md), based on the
[Agent Skills specification](https://agentskills.io/specification). `scripts/check-repo.js` enforces
the parts marked ✔.

- No examples: no sample site, business or text, in the skills or anywhere else. A model copies them, and
  every site ends up alike. Trials live outside the repository.
- One folder per skill: `skills/<name>/SKILL.md`, listed in `.claude-plugin/marketplace.json` ✔.
- Frontmatter with only `name` (the folder's name) and `description` ✔. The description has 300 to 700
  characters ✔: what it does, the words people use, and "Not for …" with the neighbouring skill ✔.
- Sections, in order: When to use, Inputs, Decision points, Workflow, Defaults, Review gate, Gotchas,
  Resources ✔ (Defaults and Resources are optional).
- Under 500 lines ✔. What only some tasks need goes in `references/`, linked from the skill ✔.
- **Decision points** are only what belongs to the person: what visitors see, money, law, publishing.
  A row says what to do when nobody can answer.
- **Review gate** is proved by a file or a command, never by the model's opinion.
- Every number has a source or says "common practice". Sources carry the date they were read.
- No country, language or trade is assumed.
- Written in English for a model; the agent talks to the person in their language.
