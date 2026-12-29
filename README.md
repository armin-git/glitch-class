# GLITCH CLASS

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

Teach **Pip**, a curious and slightly literal AI apprentice, something you know in plain words — a knot, a game rule, a science fact, or a hometown idiom — watch Pip write notebook summaries, and then run a live **3-part exam** graded strictly on what you actually taught.

**Live demo:** https://armin-git.github.io/glitch-class/

![GLITCH CLASS — sunlit chalkboard classroom](assets/catalog-1280x720.png)

Built for [Pollinations Quest #24039](https://github.com/pollinations/pollinations/issues/24039).

## Features

- **Pip Starts From Zero** — Every turn tracks Pip's mood, confidence, and structured chalkboard notes based strictly on your explanations (never asks for personal info).
- **Live 3-Part Exam** — Tests *Explain it simply*, *Try a tricky case*, and *Avoid a common mistake* using only taught facts, surfacing real gaps so you can teach another round.
- **Strict, Honest Outputs** — All dialogue, notes, confidence scores, and exam attempts are strictly validated from the live API response (zero canned fallbacks).

## Pollinations Pay & Models

- Uses `<polli-connect>` (`@pollinations/ui`, OAuth PKCE, `sessionStorage` only) — requests `text` access with a `$1` default safety cap.
- Default model: `openai/gpt-6-luna` (quest-credit compatible, `$0.075` input / `$0.375` output per 1M tokens).
- Optional alternates: `tencent/hy4-flash` and `deepseek/deepseek-v4.1-flash-1017`.

## Run Locally

No build step required:

```bash
npx serve .
```
