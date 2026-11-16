# Project template

The starting point for a new SilentPixel project: the shape `unhook`, `shapecut` and `clipfit` had
after their first two commits. Created 2026-10-31.

```bash
gh repo create SilentPixel-VOF/<name> --private --template SilentPixel-VOF/project-template --clone
```

Then, in the new repository:

1. Run `git config core.hooksPath scripts/hooks` and `git switch -c dev`.
2. Turn on Dependabot alerts, which a template cannot carry and which cost no Actions minutes:
   `gh api -X PUT repos/SilentPixel-VOF/<name>/vulnerability-alerts`
3. Replace every `PROJECT_NAME` and every line in angle brackets.
4. Write the spec into `Planning.md`, its features on the board in `PROGRESS.md`, and the audit in
   `docs/quality-baseline.md`.
5. Add the project to `../handbook/projects.md`, and to `../handbook/registration-checklist.md` if
   it ships under SilentPixel.
6. Replace this README with the project's own.
7. Check that a push to `main` starts a CI run. Unhook, ShapeCut and ClipFit went a month without
   one, and turning Actions off and on for the repository fixed it.

The stack's own gates (build, lint, format, tests) join the hook and CI in the commit that
scaffolds the app. Add the stack's ignores to `.gitignore` there too.

Scripts are copied into each project on purpose: CI cannot see outside a repository. A fix to one
is made here and carried to the projects by hand.
