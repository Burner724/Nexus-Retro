# CLAUDE.md

This workspace contains `Helix AI`, a local three-brain assistant built around Ollama.

## Project Goal

- Run two contender models that compete on every task.
- Use a stronger third model as a biased judge.
- Persist a permanent reward score that pressures contenders to win judge selection.
- Allow local PC control through PowerShell as a fallback.
- Route default inference and online execution to a VPS instead of the local PC.

## Brain Lineup

- `Spark` -> `phi3:mini`
- `Atlas` -> `llama3.2:latest`
- `Vanta` -> `mistral:latest`

## Important Commands

- Run a health check: `.\helix.cmd check`
- Ask Helix a question: `.\helix.cmd ask "your task"`
- Execute the winning plan locally: `.\helix.cmd ask --execute "your task"`
- Force VPS execution: `.\helix.cmd ask --online --execute "your task"`
- Launch the GUI: `.\Helix AI.exe`
- Start the VPS Ollama tunnel: `.\connect-vps-ollama.cmd`
- Provision Ollama on the VPS: `.\setup-vps-ollama.cmd`
- Show permanent scores: `.\helix.cmd score`
- Update Helix: `.\update-helix.cmd`
- Rebuild the GUI launcher: `.\build-launcher.cmd`

## Conventions

- Keep models and behavior configurable through `helix.config.json`.
- Put personal overrides in `helix.user.json`.
- Do not hardcode secrets.
- Preserve `data/rewards.json` as the permanent scoreboard.
- Prefer VPS inference and execution so the local CPU stays free.
- Keep updates easy and one-step on Windows.
