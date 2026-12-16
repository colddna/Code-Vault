# Capstone Build Plan: Code Vault (Week 6)

> This is the original Week 6 plan, kept unchanged for comparison. The current plan is [build-plan-week7.md](build-plan-week7.md).

## 1. PATH

**B (something new)**

**Code Vault:** a Next.js web app where I save everything I learned in this course. Each entry has a code snippet, the prompt I used to get that code, and a short note on what it does. Entries are organized by topic (EXPO, ASTRO, NEXT.JS and any topics I add), and a ranked search finds anything across all topics.

**Stack:**
- **Frontend:** Next.js (App Router) + React.
- **Backend:** Express API with MongoDB (Mongoose) and JWT login, built on my `first-server` project.

## 2. DATA MODEL (MongoDB with Mongoose)

**User**
- `name`: String, required
- `email`: String, required, unique
- `password`: String, required, stored as a bcrypt hash
- `createdAt`: Date, automatic

**Topic**: a group of related lessons (starter topics: EXPO, ASTRO, NEXT.JS)
- `name`: String, required
- `description`: String
- `userId`: ObjectId, references User
- `createdAt`: Date, automatic

**Entry**: one thing I learned, saved inside a topic
- `title`: String, required
- `code`: String, required (the code snippet)
- `language`: String, one of js / jsx / ts / astro / html / css / json / bash
- `prompt`: String (the prompt I used to get that code)
- `notes`: String (what it does and when to use it)
- `tags`: [String]
- `week`: Number (course week it came from)
- `topicId`: ObjectId, references Topic
- `userId`: ObjectId, references User
- `createdAt` / `updatedAt`: Date, automatic
- **Text index** on `title`, `code`, `prompt`, `notes` and `tags`, which powers search

**Relationships**
- A User has many Topics. A Topic has many Entries.
- Each Entry points to its Topic through `topicId` and to its owner through `userId`.
- Users only ever see their own topics and entries.
- Deleting a topic also deletes its entries.
- When a user signs up, the server creates their three starter topics: EXPO, ASTRO and NEXT.JS.
- **Guests** have no account and nothing is saved for them. They can only read the **showcase vault**: a separate account (role `showcase`) with predefined topics and entries, created by a seed script. It is never a real user's data:
  - Nobody can log in as the showcase account.
  - The guest routes only serve an account with the `showcase` role.

## 3. ROUTES & SCREENS

### API routes (Express)

**Auth**
- `POST /api/auth/signup`: create an account and the 3 starter topics
- `POST /api/auth/login`: check email and password, return a JWT

**Guest browsing** (no login, read-only, showcase vault only)
- `GET /api/public/topics`: list the showcase topics
- `GET /api/public/entries?topic=<topicId>`: list the entries in a showcase topic
- `GET /api/public/entries/search?q=<text>`: ranked search across the showcase entries
- `GET /api/public/entries/:id`: get one showcase entry

Guests have no POST, PUT or DELETE routes. Every route that changes data needs a login, so the server blocks guests even if someone gets around the hidden buttons.

**Topics** (login required)
- `GET /api/topics`: list my topics
- `POST /api/topics`: add a topic
- `PUT /api/topics/:id`: rename or edit a topic
- `DELETE /api/topics/:id`: delete a topic and its entries

**Entries** (login required)
- `GET /api/entries?topic=<topicId>`: list the entries in a topic
- `GET /api/entries/search?q=<text>`: ranked search across all my entries
- `GET /api/entries/:id`: get one entry
- `POST /api/entries`: create an entry
- `PUT /api/entries/:id`: update an entry
- `DELETE /api/entries/:id`: delete an entry

### Screens (Next.js pages)

| Page | What the user sees |
|---|---|
| `/login`, `/signup` | Login and sign-up forms, plus a **Continue as guest** button. Logged-out visitors are sent here |
| `/` (Library) | Welcome message and the most recently updated entries |
| `/topics/[id]` | All entries in one topic, shown as cards (title, language, tags) |
| `/entries/[id]` | Code box with a Copy button, the prompt, the notes, and Edit / Delete buttons |
| `/entries/new` | Form for a new entry: title, topic, language, code, prompt, notes, tags, week |
| `/entries/[id]/edit` | The same form, filled in with the entry's current content |

**Guest mode**
- "Continue as guest" opens the showcase vault without logging in.
- A banner at the top says: "You're browsing as a guest. Sign up to build your own vault." with a **Sign up** button.
- Guests can browse topics, search, open entries and use Copy.
- "+ Add topic", "+ Add entry", Edit and Delete are hidden for guests.
- If a guest opens `/entries/new` or an edit page directly, they're sent to `/signup`.

**Knowledge Panel:** on the left side of every page, in `layout.js`, so it stays on screen between pages.

```
┌─────────────────────────┐
│  CODE VAULT             │
│  [ Search...         ]  │
│                         │
│  ▸ EXPO                 │
│  ▾ ASTRO                │
│      • Islands          │
│      • Content pages    │
│      + Add entry        │
│  ▸ NEXT.JS              │
│                         │
│  + Add topic            │
│  Log out                │
└─────────────────────────┘
```

- Clicking a topic opens its list of entries underneath it.
- "+ Add entry" opens the new entry form with that topic already chosen.
- "+ Add topic" adds a new topic, like "Express & MongoDB" or "HTML/CSS".
- Typing in the search box shows ranked results in place of the topic list.

**Empty and error states**
- "No entries yet. Add your first one."
- "No results for '…'"
- "Can't reach the server", with a Retry button
- Delete asks "Delete this entry?" before removing anything

## 4. UNTAUGHT FEATURE

**Ranked full-text search in the Knowledge Panel.** Typing something like "jwt" or "useState" searches every entry's title, code, prompt, notes and tags across all topics and shows the best matches first.

**What I need to learn:** MongoDB text indexes (`$text` queries sorted by `textScore`), and debouncing the search box in React so it only searches after I stop typing.
