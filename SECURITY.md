# Security policy

leesbaar is free and open source, published and maintained by **SilentPixel V.O.F.** This is its
cybersecurity policy, for anyone who uses it, builds on it or finds a weakness in it. We follow the
duties of an open-source software steward in the EU Cyber Resilience Act (Regulation 2024/2847,
article 24).

## Reporting a vulnerability

Email **`security@silentpixel.net`**, in English or Dutch. Please do not open a public issue for a
vulnerability that is not fixed yet.

Helpful to include: the version or commit, what an attacker could do, and the steps or a small file
that shows it. Leave out personal data and other people's text. Say whether you know of anyone
using the vulnerability already: that changes how fast we and others must act.

You can report a weakness you are not sure about. We take no legal action over research done in
good faith on your own machine and your own files.

## What we do with a report

1. **Answer** within a week, and keep you informed until it is settled.
2. **Record** it privately: the weakness, the versions it touches, its severity and our decision.
3. **Fix** it without delay, the most serious first, with a test that fails without the fix. If
   the cause is in a dependency, we report it to that project too.
4. **Release** the fix as a new version, apart from new features where we can.
5. **Publish** what was wrong, which versions have it and how to get the fix, as a security
   advisory on this repository, once the fix is out. We credit you if you want that.

If we learn that a vulnerability is being **actively exploited**, we warn users. We also report it
through the EU's single reporting platform, to the national security response team (CSIRT) and the
EU's cybersecurity agency (ENISA). They get an early warning within 24 hours and more within 72.

Anyone who works on leesbaar or builds on it may also report there voluntarily (article 15). That
covers vulnerabilities, incidents and near misses, and we encourage it.

## Supported versions

Only the latest release gets security fixes. Update to it before reporting, if you can.

## What to know when you run it

- **It runs code from the project it checks, if that project uses modules.** A `.ts` or `.js`
  dictionary is imported, so its code runs with your rights. That holds for one you name and for
  one named in the project's `leesbaar.config.json`. Do not run leesbaar with such
  paths on a repository you do not trust. In CI, give the job that checks outside pull requests no
  secrets and read-only rights.
- **HTML, Markdown, JSON and the other text formats are only parsed**, never run.
- **No network calls and no telemetry** in leesbaar's own code. It writes to the terminal, to a
  baseline file when you ask for one, and to GitHub's job summary under `--github`.
- **`--lint` starts Python**: the one in `LEESBAAR_PYTHON`, else a `.venv` in leesbaar's own
  folder, else the one on your `PATH`. Its packages come from their own projects.

A way around any of these is a vulnerability: please report it. Wrong or missing readability
findings are ordinary bugs, for a public issue.

## How we keep it safe

- One runtime dependency (`parse5`), pinned, with a committed lockfile. A new dependency is a
  decision with a written reason.
- Dependabot alerts are on for this repository.
- Every commit is checked for credentials, and CI runs the tests before a release.
- Only the two owners can release. leesbaar is not on npm yet. Publishing there will go through
  GitHub Actions, with provenance and no stored npm token (`.github/workflows/publish.yml`).

## Authorities

Market surveillance authorities can reach us at the same address. We cooperate with them and
provide this policy and our records on request.

Last reviewed: 2027-01-01. We review it every year and after each serious report.
