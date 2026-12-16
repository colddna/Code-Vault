# Code Vault

**A personal library for code you got from AI, saved together with the prompt that produced it.**

Each entry keeps the code, the prompt, your notes, the language, tags and a date, sorted into topics. One search box finds anything across all of them.

This is the Week 7 rebuild of Code Vault, put together one piece at a time: each feature and each fix is its own commit.

## Folders

| Folder | What's in it |
|---|---|
| [`api/`](https://github.com/colddna/Code-Vault/tree/main/api) | Express + MongoDB API (TypeScript), deployed on Render |
| `web/` | Next.js website (TypeScript), deployed on Vercel (added when the website is built) |
| [`shared/`](https://github.com/colddna/Code-Vault/tree/main/shared) | Types and zod validation schemas used by both the website and the API |
| [`docs/`](https://github.com/colddna/Code-Vault/tree/main/docs) | Planning documents and diagrams |

## Planning documents

- [Architecture](https://github.com/colddna/Code-Vault/blob/main/ARCHITECTURE.md): system diagram, deployment, data model, API reference, and the key decisions with the reasons behind them
- [Value statement](https://github.com/colddna/Code-Vault/blob/main/docs/value-statement.md)
- [Week 7 build plan](https://github.com/colddna/Code-Vault/blob/main/docs/build-plan-week7.md) (and the [original Week 6 plan](https://github.com/colddna/Code-Vault/blob/main/docs/build-plan-week6.md))
- [API design](https://github.com/colddna/Code-Vault/blob/main/docs/api-design.md)
- [Data model](https://github.com/colddna/Code-Vault/blob/main/docs/data-model.md) and its [diagram](https://github.com/colddna/Code-Vault/blob/main/docs/data-model.excalidraw)
- [System diagram](https://github.com/colddna/Code-Vault/blob/main/docs/system-diagram.excalidraw)
- [Component tree](https://github.com/colddna/Code-Vault/blob/main/docs/component-tree.excalidraw)
- [Security review](https://github.com/colddna/Code-Vault/blob/main/SECURITY-REVIEW.md)
- [Future improvements](https://github.com/colddna/Code-Vault/blob/main/FUTURE.md): what was parked, and why

GitHub shows `.excalidraw` files as text. To see the drawing, download the file and open it at [excalidraw.com](https://excalidraw.com) (Menu → Open), or with the Excalidraw extension for VS Code.

## Requirements

Node.js 22 or newer (see [`.nvmrc`](https://github.com/colddna/Code-Vault/blob/main/.nvmrc)).
