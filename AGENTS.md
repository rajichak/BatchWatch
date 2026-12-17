# BatchWatch contributor rules

- Keep Node.js dependency-free unless the owner approves a dependency.
- Keep the supported scope to a single chronologically ordered job or retry chain.
- Preserve raw evidence and return Unknown cause for unsupported failure patterns.
- Only mark Recovered after an explicit job or retry success after a recognized failure signal.
- Use only synthetic logs in source, tests, screenshots, and public evidence.
- Run `npm test` after changes. Add tests for each new classification and outcome.
- In docs/evidence-pack.md, record real stage evidence, model and reasoning effort; never invent execution outcomes or sessions.
- Never execute uploaded Python files. Check syntax only; diagnose runtime errors from tracebacks.
