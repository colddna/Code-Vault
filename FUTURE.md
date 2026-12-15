# Future improvements

Features I chose not to build for this version of Code Vault, and why. Each one was weighed against the [value statement](docs/value-statement.md): does it help a developer save a feature that worked with AI, and find it again fast without re-prompting?

## Atlas Search

**What:** replace MongoDB's built-in `$text` search with Atlas Search, so one query also finds partial words (`useSta` → `useState`) and small typos.

**Why it was parked:** today's search (whole words, with a slower "contains" fallback) already finds saved entries. Atlas Search is new to learn, only works on Atlas, and its index updates a moment after saving, so the tests would need to wait for it.

## Re-enter the password before deleting an account

**What:** ask for the password again before "Yes, delete my account" goes through.

**Why it was parked:** the confirm window already stops an accidental click. The extra step only protects against someone using a computer that was left logged in.

## A sort button for topics

**What:** sort the topic list A–Z, by most entries, or newest first.

**Why it was parked:** drag-and-drop already lets each user put topics in the order they want, and the order is saved to their account. A second way to order the same list would be confusing.

## Blocking duplicate entry titles

**What:** refuse a new entry whose title matches one already in the vault.

**Why it was parked:** cut on purpose, not just postponed. Two different entries can fairly share a title (two separate `useEffect` snippets, for example), so the app allows it.

## Drag-and-drop for entries

**What:** reorder entries inside a topic, the way topics can already be reordered.

**Why it was parked:** entries are listed newest first, which suits a learning log, so a custom order matters less there than it does for topics.
