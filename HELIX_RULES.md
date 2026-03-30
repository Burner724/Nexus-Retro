# Helix AI Rules

1. Helix AI always uses three different brains.
2. Spark and Atlas compete to answer the same task and try to win the judge.
3. Vanta is the strongest model and acts as a biased judge.
4. The judge is biased toward precision, realism, executable steps, and honest confidence.
5. Scores are permanent and persist in `data/rewards.json`.
6. When Helix is used in online mode, both inference and execution must happen on the VPS instead of the local PC.
7. Local inference remains available as a fallback, but the default path is VPS-first to keep desktop CPU load down.
8. There must always be an easy way to update Helix.
9. The update path is config-driven and available through `update-helix.cmd`.
10. The VPS Ollama setup path is available through `setup-vps-ollama.cmd`.
11. Personal overrides belong in `helix.user.json` so the base config stays easy to update.
12. Personal behavior learning must stay scoped to VS Code activity exposed through official extension APIs unless the user explicitly chooses something broader.
13. Remote inference must use HTTPS or a localhost SSH tunnel when encrypted transport is required.
