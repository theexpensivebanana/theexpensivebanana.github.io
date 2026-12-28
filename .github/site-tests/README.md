# Site tests (saved-progress gate)

Copied unchanged from the studio repo (`tools/research/site-tests/`).

- `fixture-gate.mjs`: loads real saved data from every released version (`fixtures/`), restores every released backup
  file and code (`fixtures-backups/`), and fails if any visitor would see a
  different plan, lose ticks or lose fields. With `--prev`, it also checks a rollback to the previous release.
- `release-checks.mjs`: the planner uses the live storage key, previews use preview keys only, no preview bar in production.
- `smoke.mjs`: after a deploy, the live site serves this commit's planner and the 3-page workbook.

The rule, the release checklist and the rollback procedure are in the studio repo's `docs/website-standards.md`.
