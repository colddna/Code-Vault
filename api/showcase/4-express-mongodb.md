---
name: EXPRESS & MONGODB
description: APIs with Express, Mongoose and JWT login. (Built in first-server and the Code Vault API.)
---

## requireAuth middleware (JWT)

tags: jwt, auth, middleware, express

### Prompt

Protect my routes: require an "Authorization: Bearer <token>" header with a valid JWT, and put the decoded user on req.user.

### Notes

Pin the algorithm (HS256) so a token cannot choose a weaker one. Return 401 for a missing, malformed, invalid or expired token.

### Code

````js
import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const match = req.headers.authorization?.match(/^Bearer\s+(\S+)$/i);
  if (!match) return res.status(401).json({ error: 'Authorization header missing' });

  try {
    req.user = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    return next();
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
    return res.status(401).json({ error: message });
  }
}
````

## Hash passwords with a pre-save hook

tags: bcrypt, mongoose, security

### Prompt

Store passwords as bcrypt hashes, never plain text, and only re-hash when the password changes.

### Notes

isModified("password") stops the hook from hashing an already-hashed password when other fields are saved.

### Code

````js
import bcrypt from 'bcryptjs';

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});
````

## Ranked search with a text index

tags: search, mongodb, text index, untaught

### Prompt

Search entries by title, tags, prompt, notes and code, with the best matches first. A match in the title should count more than one in the code.

### Notes

One text index per collection. Weights decide how much each field counts. Gotcha: a field called "language" is read as the human language of the document, so set language_override to another name.

### Code

````js
entrySchema.index(
  { title: 'text', tags: 'text', prompt: 'text', notes: 'text', code: 'text' },
  {
    weights: { title: 10, tags: 6, prompt: 3, notes: 2, code: 1 },
    language_override: 'searchLanguage',
  }
);

const results = await Entry.find(
  { userId, $text: { $search: q } },
  { score: { $meta: 'textScore' } }
).sort({ score: { $meta: 'textScore' } });
````
