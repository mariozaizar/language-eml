# Security Policy

## Supported Versions

We actively maintain and provide security updates for the current release series of `language-eml`.

| Version | Supported          |
| ------- | ------------------ |
| 1.4.x   | :white_check_mark: |
| 1.3.x   | :white_check_mark: |
| < 1.3.0 | :x:                |

## Reporting a Vulnerability

The maintainers of `language-eml` take security seriously. If you discover or suspect a security vulnerability in this project, we appreciate your help in disclosing it to us responsibly.

### How to Report

Please **do not report security vulnerabilities through public GitHub issues**.

Instead, please report vulnerabilities confidentially through one of the following methods:

1. **GitHub Private Vulnerability Reporting (Preferred)**:
   - Navigate to the [Security Advisories](https://github.com/mariozaizar/language-eml/security/advisories) tab of this repository.
   - Click **"Report a vulnerability"** to submit a confidential report directly to the repository maintainers.
2. **Maintainer Contact**:
   - If the advisory reporting form is not accessible, you can contact the project maintainer via their GitHub profile ([@mariozaizar](https://github.com/mariozaizar)).

### Information to Include in Your Report

To help us investigate and triage your report efficiently, please include:

- **Type of issue**: (e.g., ReDoS, memory exhaustion, injection, path traversal).
- **Affected component**: Specific files or functions (e.g., `lib/language-eml-view.js`, grammars).
- **Reproduction steps**: A minimal code snippet, command, or sample `.eml` file demonstrating the issue.
- **Impact assessment**: Explanation of potential exploitability, denial-of-service, or host impact.
- **Suggested remediation**: Any suggested patch, regex adjustment, or mitigation (if available).

### Response Process

- **Acknowledgment**: We aim to acknowledge receipt of confidential vulnerability reports within **48 hours**.
- **Investigation & Patch**: We will investigate the reported issue, assess its severity, and develop a fix in a private branch or advisory fork.
- **Coordinated Release**: A patch will be published in a new SemVer release, accompanied by an advisory attribution crediting the reporter (unless anonymity is preferred).

### Scope

In-scope security topics include:
- Catastrophic regular expression backtracking (ReDoS) or resource exhaustion in parser and view logic.
- Insecure input deserialization, code execution, or script injection in preview renderers.
- Critical vulnerabilities discovered in direct package dependencies.
