// Reads the showcase vault from the Markdown files in api/showcase (see its README.md).
// One file per topic; the number at the start of the file name sets the sidebar order.
import fs from 'node:fs';
import path from 'node:path';
import { entryCreateSchema, topicCreateSchema, type Language } from '@code-vault/shared';

export type ShowcaseEntry = {
  title: string;
  language: Language;
  tags: string[];
  prompt: string;
  notes: string;
  code: string;
};

export type ShowcaseTopic = { name: string; description: string; entries: ShowcaseEntry[] };

/** Same rules as POST /api/entries, so the showcase can never hold an entry a user couldn't save. */
const entrySchema = entryCreateSchema.omit({ topicId: true, date: true });

/** Topic files: "1-expo.md", "2-astro.md", ... (README.md and anything else is skipped). */
const TOPIC_FILE = /^(\d+)-.+\.md$/;

/** A code block opens with four backticks and the language (````ts) and closes with four backticks. */
const FENCE = '````';

const SECTIONS = { Prompt: 'prompt', Notes: 'notes', Code: 'code' } as const;

/** Turns one topic file into its topic and entries. Throws, naming the file and entry, on any mistake. */
export function parseTopicFile(text: string, fileName: string): ShowcaseTopic {
  const fail = (message: string): never => {
    throw new Error(`${fileName}: ${message}`);
  };
  const lines = text.replace(/\r\n/g, '\n').split('\n');

  // Front matter: the topic's name and description between two "---" lines.
  if (lines[0] !== '---') fail('must start with a "---" line, then name: and description:');
  const end = lines.indexOf('---', 1);
  if (end === -1) fail('the front matter has no closing "---" line');
  const meta: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const match = /^(\w+):\s*(.*)$/.exec(line);
    if (match) meta[match[1]!] = match[2]!.trim();
  }
  const topic = topicCreateSchema.safeParse({ name: meta.name, description: meta.description ?? '' });
  if (!topic.success) fail(topic.error.issues[0]!.message);

  type Draft = { title: string; tags: string; language?: string; prompt: string[]; notes: string[]; code: string[] };
  const drafts: Draft[] = [];
  let current: Draft | undefined;
  let section: 'prompt' | 'notes' | 'code' | undefined;
  let inCode = false;

  for (const [i, line] of lines.slice(end + 1).entries()) {
    const where = `line ${end + 2 + i}`;
    if (inCode) {
      // Inside a code block nothing is read as a heading: code may hold "## " or "---" lines.
      if (line === FENCE) inCode = false;
      else current!.code.push(line);
      continue;
    }
    if (line.startsWith('## ')) {
      current = { title: line.slice(3).trim(), tags: '', prompt: [], notes: [], code: [] };
      drafts.push(current);
      section = undefined;
      continue;
    }
    if (!current) {
      if (line.trim()) fail(`${where}: text before the first "## " entry title`);
      continue;
    }
    if (line.startsWith('### ')) {
      const name = line.slice(4).trim();
      if (!(name in SECTIONS)) fail(`${where}: unknown section "${name}" (use Prompt, Notes or Code)`);
      section = SECTIONS[name as keyof typeof SECTIONS];
      continue;
    }
    if (section === 'code') {
      if (line.startsWith(FENCE)) {
        if (current.language !== undefined) fail(`"${current.title}" has more than one code block`);
        current.language = line.slice(FENCE.length).trim() || 'js';
        inCode = true;
      } else if (line.trim()) {
        fail(`${where}: code must be inside a ${FENCE} block`);
      }
      continue;
    }
    if (section) {
      current[section].push(line);
      continue;
    }
    const tags = /^tags:\s*(.*)$/.exec(line);
    if (tags) current.tags = tags[1]!;
    else if (line.trim()) fail(`${where}: expected "tags:" or a "### " section under "${current.title}"`);
  }
  if (inCode) fail(`"${current!.title}": a code block is never closed with ${FENCE}`);

  const entries = drafts.map((draft) => {
    const result = entrySchema.safeParse({
      title: draft.title,
      code: draft.code.join('\n'),
      language: draft.language,
      tags: draft.tags,
      prompt: draft.prompt.join('\n').trim(),
      notes: draft.notes.join('\n').trim(),
    });
    if (!result.success) fail(`"${draft.title || '(no title)'}": ${result.error.issues[0]!.message}`);
    return result.data as ShowcaseEntry;
  });

  return { name: topic.data!.name, description: topic.data!.description ?? '', entries };
}

/** Every topic file in the folder, in the order of the numbers in their names. */
export function loadShowcase(dir: string): ShowcaseTopic[] {
  const files = fs
    .readdirSync(dir)
    .filter((f) => TOPIC_FILE.test(f))
    .sort((a, b) => Number(TOPIC_FILE.exec(a)![1]) - Number(TOPIC_FILE.exec(b)![1]));
  if (files.length === 0) throw new Error(`No topic files (like 1-expo.md) in ${dir}`);
  return files.map((f) => parseTopicFile(fs.readFileSync(path.join(dir, f), 'utf8'), f));
}
