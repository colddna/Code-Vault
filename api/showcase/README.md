# Showcase vault

The topics and entries guests see when they choose **Continue as guest**. Edit these files, then load them:

```
npm run seed:showcase -w api
```

Each run replaces the whole showcase with these files, and every entry gets that day's date. Real accounts are never touched. Restart the API afterwards.

## One file per topic

The number at the start of the name sets the sidebar order: `1-expo.md`, `2-astro.md`, and so on. Inside, the topic first, then its entries. The first entry in the file shows first.

`````
---
name: EXPRESS
description: APIs with Express and MongoDB.
---

## Protect a route with JWT

tags: jwt, express, auth

### Prompt

The prompt you gave the AI.

### Notes

What you learned.

### Code

````js
export function requireAuth(req, res, next) { … }
````
`````

- `## ` starts an entry; the rest of the line is its title.
- `tags:` is optional, separated by commas.
- `### Prompt` and `### Notes` are optional.
- `### Code` is required: one block between lines of **four** backticks, with the language after the opening ones (`js`, `jsx`, `ts`, `tsx`, `astro`, `html`, `css`, `json`, `bash` or `text`).

Every entry is checked with the same rules as adding one in the app (title and code required, length limits, at most 10 tags). If anything is wrong, the seed stops before changing anything and names the file and entry.
