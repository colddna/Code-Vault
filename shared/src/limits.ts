// Every limit in one place. The website's forms and the API's checks both read these,
// so they can never disagree.

export const LIMITS = {
  user: {
    nameMax: 60,
    emailMax: 254, // the longest an email address can be (RFC 5321)
    passwordMin: 8,
    passwordMaxBytes: 72, // bcrypt ignores everything after a password's first 72 bytes
  },
  topic: {
    nameMax: 60,
    descriptionMax: 300,
  },
  entry: {
    titleMax: 120,
    codeMax: 20_000,
    promptMax: 5_000,
    notesMax: 5_000,
    tagsMax: 10,
    tagMax: 30,
    dateMin: '1970-01-01', // an entry's date: no earlier than this, and no later than tomorrow
  },
  searchMax: 100,
  cityMax: 100,
} as const;

export const LANGUAGES = ['js', 'jsx', 'ts', 'tsx', 'astro', 'html', 'css', 'json', 'bash', 'text'] as const;
export type Language = (typeof LANGUAGES)[number];

export const ROLES = ['user', 'admin', 'showcase'] as const;
export type Role = (typeof ROLES)[number];
