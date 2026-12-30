# Site tests (saved-progress gate)

Copied unchanged from the studio repo (`tools/research/site-tests/`).

- `fixture-gate.mjs`: loads real saved data from every released version (`fixtures/`), restores every released backup
  file and code (`fixtures-backups/`), and fails if any visitor would see a
  different plan, lose ticks or lose fields. With `--prev`, it also checks a rollback to the previous release.
- `release-checks.mjs`: observes in a browser which storage keys the planner reads and writes (live key only; previews use
  preview keys only); no preview bar in production.
- `rollback-gate.mjs`: newer release → older release → newer release, for every fixture and backup: plans, plan IDs, deposit
  history and backups stay intact. Runs on every release for every approved rollback target.
- `split-gate.mjs`: uses the Split Calculator in a browser with every fixture's saved plans on the device; blocks any storage, any
  request, any change to saved plans, and any link to a page that isn't in the build. A build without the tool is
  blocked too, unless it's a registered older release (a rollback).
- `releases.json`: the released versions, their commits and hashes, and which are approved rollback targets. Only a
  byte-identical copy of a registered release gets that release's exceptions.
- `live-compare.mjs`: every file on the live site is byte for byte the given release. Rehearsal branches run it, with the smoke
  test, against the release before the one being rehearsed. Read-only.
- `smoke.mjs`: after a deploy, the live site serves this commit's planner and the 3-page workbook.

The rule, the release checklist and the rollback procedure are in the studio repo's `docs/website-standards.md`.
