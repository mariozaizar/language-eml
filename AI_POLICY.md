# AI Contribution Policy

AI coding tools and agents are welcome in this repository, including by the maintainers themselves. This policy draws a clear line between thoughtful, human-reviewed AI assistance and unattended automated pull requests.

## Core Principles

### 1. AI Assistance Is Welcome, Unattended Bots Are Not

- Using AI tools (such as coding assistants, editors, or agents) to help write code, tests, or documentation is permitted.
- Fully autonomous or unattended bots that scrape issues, spray pull requests across repositories, or submit changes without active human oversight are not permitted and will be closed.

### 2. Human Accountability

- Every contributor takes full responsibility for every line they submit, regardless of which tools helped draft it.
- You must read, understand, and locally verify all changes (including running the project's test and build checks) before opening a pull request.
- If you cannot explain why a change works, how it handles edge cases, or how it fits the codebase, it is not ready for review.

### 3. Human Communication

- Pull request descriptions, issue comments, and review replies should be written by a human in their own words.
- Do not use automated agents or LLM proxies to respond to maintainer feedback or debate review comments.

### 4. Transparency & Disclosure

- If AI tools played a substantial role in creating a pull request, please note it briefly in the pull request description and confirm that you personally reviewed and tested the changes.
- Contributors using AI coding agents must follow the repository's technical guardrails and contribution rules in [AGENTS.md](AGENTS.md).

## Enforcement

Pull requests that show clear signs of unattended bot generation, unverified "drive-by" submissions, hallucinated APIs, or automated review replies may be closed without review. Maintainers may also pause or restrict contributions from accounts that repeatedly submit unreviewed automated pull requests.
