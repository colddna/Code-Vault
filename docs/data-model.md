# Data Model: Code Vault

Code Vault stores its data in MongoDB Atlas (database `code-vault-w7`) through Mongoose. There are four collections: **users**, **topics**, **entries** and **revokedtokens**. The diagram is in `data-model.excalidraw`.

```
User ─1──────many─▶ Topic ─1──────many─▶ Entry
  │                                        ▲
  └─1──────────────────many────────────────┘   (Entry.userId)

RevokedToken: no reference; holds the id (jti) of a logged-out JWT
```

## User

One account. Also used for the showcase account that guests browse.

| Field | Type | Required | Default | Rules |
|---|---|---|---|---|
| `_id` | ObjectId | auto | auto | |
| `name` | String | Yes | | Trimmed, 60 characters max |
| `email` | String | Yes | | Unique, trimmed, stored lowercase, 254 characters max, must look like an email |
| `password` | String | Yes | | 8 to 72 characters when chosen; stored only as a bcrypt hash (cost 10) |
| `role` | String | | `user` | One of `user`, `admin`, `showcase` |
| `location` | Object | | none | The city chosen in Settings, as the weather service matched it (see below) |
| `avatar` | Object | | none | The profile picture (see below); never loaded unless asked for |
| `createdAt` | Date | auto | now | |
| `updatedAt` | Date | auto | now | |

**`location`** (optional)

| Field | Type | Required | Rules |
|---|---|---|---|
| `name` | String | Yes | 100 characters max |
| `region` | String | | 100 characters max, for example "Texas" |
| `country` | String | | 2-letter code, for example "US" |
| `lat` | Number | Yes | −90 to 90 |
| `lon` | Number | Yes | −180 to 180 |

**`avatar`** (optional, `select: false`)

| Field | Type | Required | Rules |
|---|---|---|---|
| `data` | Buffer | Yes | The image bytes; the browser shrinks it to 256×256, and the API refuses more than 512 KB |
| `contentType` | String | Yes | `image/png`, `image/jpeg` or `image/webp`, taken from the file's first bytes |
| `updatedAt` | Date | Yes | When it was uploaded |

**Indexes:** `email` (unique).

**Never sent to the browser:** `password` (the API builds its own `{ id, email, name, role }` object), `avatar` (only `GET /api/profile/avatar` sends it, to its owner), and `lat` / `lon`.

## Topic

A group of entries, shown in the sidebar.

| Field | Type | Required | Default | Rules |
|---|---|---|---|---|
| `_id` | ObjectId | auto | auto | |
| `name` | String | Yes | | Trimmed, 60 characters max, unique per user ignoring case |
| `description` | String | | `""` | Trimmed, 300 characters max |
| `order` | Number | | `0` | Position in the sidebar; a new topic goes last |
| `userId` | ObjectId → User | Yes | | The owner, always taken from the login token |
| `createdAt` | Date | auto | now | |
| `updatedAt` | Date | auto | now | |

**Indexes:** `{ userId, name }`, unique, case-insensitive (collation strength 2). One user can't have "EXPO" and "expo"; two different users can both have "EXPO".

**Not stored:** `entryCount`. The API counts each topic's entries when it lists topics.

## Entry

One saved snippet with the prompt that produced it.

| Field | Type | Required | Default | Rules |
|---|---|---|---|---|
| `_id` | ObjectId | auto | auto | |
| `title` | String | Yes | | Trimmed, 120 characters max |
| `code` | String | Yes | | 20,000 characters max |
| `language` | String | | `js` | One of `js` `jsx` `ts` `tsx` `astro` `html` `css` `json` `bash` `text` |
| `prompt` | String | | `""` | Trimmed, 5,000 characters max |
| `notes` | String | | `""` | Trimmed, 5,000 characters max |
| `tags` | [String] | | `[]` | At most 10, each 30 characters max; stored lowercase with no repeats |
| `date` | Date | Yes | today | Picked from the form's drop-down calendar; editable. Showcase entries get the day they were loaded |
| `topicId` | ObjectId → Topic | Yes | | Must be one of the owner's own topics |
| `userId` | ObjectId → User | Yes | | The owner, always taken from the login token |
| `createdAt` | Date | auto | now | |
| `updatedAt` | Date | auto | now | |

**Indexes:**
- `{ userId, topicId, updatedAt: -1 }`: lists a user's entries in a topic, most recently changed first.
- **Weighted text index** `entry_search` on `title` (weight 10), `tags` (6), `prompt` (3), `notes` (2) and `code` (1), for ranked search. It sets `language_override: "searchLanguage"`: by default MongoDB reads a field called `language` as the human language of the text, and values like `"js"` would make every save fail.

**Changed since Week 6:** `week` (a number from 1 to 52) is replaced by `date`.

## RevokedToken

Tokens that were logged out before they expired. A JWT stays valid until it expires, so logout records its id here and the auth middleware refuses any token on this list.

| Field | Type | Required | Rules |
|---|---|---|---|
| `_id` | ObjectId | auto | |
| `jti` | String | Yes | Unique; the token's own id, set when it was signed |
| `expiresAt` | Date | Yes | When the token would have expired anyway |

**Indexes:** `jti` (unique); `expiresAt` is a TTL index (`expires: 0`), so MongoDB deletes each record once its token would have expired. The collection only ever holds tokens that could still be used.

## Relationships and rules

| Rule | How it's enforced |
|---|---|
| A User has many Topics; each Topic belongs to one User | `Topic.userId` |
| A Topic has many Entries; each Entry is in one Topic | `Entry.topicId` |
| A User has many Entries; each Entry belongs to one User | `Entry.userId` (stored on the entry as well as its topic, so every query can filter by owner directly) |
| Users only ever see their own topics and entries | Every query includes `userId` from the verified token; another user's data answers 404, the same as data that doesn't exist |
| An entry can only be filed under its owner's own topic | Checked on create and update before saving |
| Deleting a topic deletes its entries | `DELETE /api/topics/:id` deletes the entries first, then the topic |
| Signing up creates three starter topics | EXPO, ASTRO and NEXT.JS, with `order` 0, 1 and 2 |
| The showcase account is read-only and can't log in | `role: "showcase"`; login refuses it, and guest routes only read an account with that role |
| A logged-out token can't be used again | Its `jti` is in RevokedToken until it expires |

## What the browser receives

| Stored | Sent as |
|---|---|
| User | `{ id, email, name, role }` |
| `User.location` | `{ name, region, country }` |
| Topic | The topic plus `entryCount` |
| Entry, in lists and search | An entry card: no `code`, `prompt` or `notes`, plus a `preview` (the code's first 4 lines, 300 characters max) |
| Entry, opened | The whole entry, with `topicId` filled in as `{ _id, name }` |
