"use client";

// Topics and entry lists, for a logged-in user (their own vault) or a guest (the showcase,
// through the read-only /api/public routes). Every page and the sidebar read them from here,
// so one change (a new topic, a rename) shows everywhere at once.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Entry, EntryCard, EntryCreateData, SearchResult, Topic, TopicCreateInput, TopicUpdateInput } from "@code-vault/shared";
import { ApiError, apiFetch } from "./api";
import { useSession } from "./session";

/**
 * Whose vault this is, and how to reach it:
 * - user:  /api/... with the token
 * - guest: /api/public/... with no token (read-only)
 * `who` goes in every query key, so one person's lists are never shown to another.
 */
export function useVaultAccess() {
  const { session } = useSession();
  if (session.mode === "user") {
    return { ready: true, canEdit: true, who: `user:${session.user.id}`, base: "/api", token: session.token as string | null };
  }
  return { ready: session.mode === "guest", canEdit: false, who: "guest", base: "/api/public", token: null };
}

export const vaultKeys = {
  topics: (who: string) => ["topics", who] as const,
  /** Every entry list of this person: the recent list and each topic's list. */
  entries: (who: string) => ["entries", who] as const,
  entryList: (who: string, topicId?: string) => ["entries", who, topicId ?? "recent"] as const,
  entry: (who: string, id: string) => ["entry", who, id] as const,
  /** Under "entries", so adding, editing or deleting an entry refreshes the search results too. */
  search: (who: string, q: string) => ["entries", who, "search", q] as const,
};

/** The topics, in sidebar order, each with its entry count. */
export function useTopics() {
  const { ready, who, base, token } = useVaultAccess();
  return useQuery({
    queryKey: vaultKeys.topics(who),
    enabled: ready,
    queryFn: ({ signal }) => apiFetch<Topic[]>(`${base}/topics`, { token, signal }),
  });
}

/** One topic's entries (newest change first), or without a topic the most recently updated ones. */
export function useEntries(topicId?: string, { enabled = true } = {}) {
  const { ready, who, base, token } = useVaultAccess();
  const query = topicId ? `?topic=${encodeURIComponent(topicId)}` : "";
  return useQuery({
    queryKey: vaultKeys.entryList(who, topicId),
    enabled: ready && enabled,
    queryFn: ({ signal }) => apiFetch<EntryCard[]>(`${base}/entries${query}`, { token, signal }),
  });
}

/** Add, rename, delete and reorder topics (logged-in users only). Each refreshes the lists that changed. */
export function useTopicActions() {
  const { who, token } = useVaultAccess();
  const client = useQueryClient();
  const refreshTopics = () => client.invalidateQueries({ queryKey: vaultKeys.topics(who) });

  const create = useMutation({
    mutationFn: (input: TopicCreateInput) => apiFetch<Topic>("/api/topics", { method: "POST", body: input, token }),
    onSuccess: refreshTopics,
  });

  const update = useMutation({
    mutationFn: ({ id, ...input }: TopicUpdateInput & { id: string }) =>
      apiFetch<Topic>(`/api/topics/${id}`, { method: "PUT", body: input, token }),
    // Entry cards show their topic's name, so a rename refreshes them too.
    onSuccess: () => Promise.all([refreshTopics(), client.invalidateQueries({ queryKey: vaultKeys.entries(who) })]),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/topics/${id}`, { method: "DELETE", token }),
    // Not awaited: the page that deleted the topic must get to leave first. If the lists were
    // refreshed before that, its own topic would vanish from under it ("doesn't exist") and
    // the page would be gone before it could move on to the Library.
    onSuccess: () => {
      void refreshTopics();
      void client.invalidateQueries({ queryKey: vaultKeys.entries(who) });
    },
  });

  // Drag-and-drop in the sidebar: the new order shows at once (here, in the cache), then is
  // saved. If saving fails, the old order comes back and the list is read again from the API.
  const reorder = useMutation({
    mutationFn: (ids: string[]) => apiFetch<Topic[]>("/api/topics/order", { method: "PUT", body: { ids }, token }),
    onMutate: async (ids) => {
      const key = vaultKeys.topics(who);
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<Topic[]>(key);
      if (before) {
        const byId = new Map(before.map((t) => [t._id, t]));
        client.setQueryData<Topic[]>(key, ids.flatMap((id) => byId.get(id) ?? []));
      }
      return { before };
    },
    onError: (_err, _ids, context) => {
      if (context?.before) client.setQueryData(vaultKeys.topics(who), context.before);
      void refreshTopics();
    },
    onSuccess: (topics) => client.setQueryData(vaultKeys.topics(who), topics),
  });

  return { create, update, remove, reorder };
}

/**
 * Search the vault (a guest searches the showcase). An empty query asks nothing.
 * Typing on cancels the search that is now out of date: TanStack Query aborts its request
 * (through `signal`) once nothing shows it any more. The last results stay on screen
 * until the new ones arrive, so the list doesn't flash empty between keystrokes.
 */
export function useSearch(q: string) {
  const { ready, who, base, token } = useVaultAccess();
  return useQuery({
    queryKey: vaultKeys.search(who, q),
    enabled: ready && q.length > 0,
    queryFn: ({ signal }) =>
      apiFetch<SearchResult>(`${base}/entries/search?q=${encodeURIComponent(q)}`, { token, signal }),
    placeholderData: keepPreviousData,
  });
}

/** One whole entry: the code, prompt and notes. Someone else's entry is a 404, like a missing one. */
export function useEntry(id: string) {
  const { ready, who, base, token } = useVaultAccess();
  return useQuery({
    queryKey: vaultKeys.entry(who, id),
    enabled: ready,
    queryFn: ({ signal }) => apiFetch<Entry>(`${base}/entries/${encodeURIComponent(id)}`, { token, signal }),
    // A missing entry won't appear by asking again.
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  });
}

/** Add, edit and delete entries (logged-in users only). Lists and topic counts refresh afterwards. */
export function useEntryActions() {
  const { who, token } = useVaultAccess();
  const client = useQueryClient();
  // Entry lists, and the topic counts ("EXPO (3)"). Not awaited: the page moves on first.
  const refreshLists = () => {
    void client.invalidateQueries({ queryKey: vaultKeys.entries(who) });
    void client.invalidateQueries({ queryKey: vaultKeys.topics(who) });
  };

  const create = useMutation({
    mutationFn: (input: EntryCreateData) => apiFetch<Entry>("/api/entries", { method: "POST", body: input, token }),
    onSuccess: (entry) => {
      client.setQueryData(vaultKeys.entry(who, entry._id), entry);
      refreshLists();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, ...input }: EntryCreateData & { id: string }) =>
      apiFetch<Entry>(`/api/entries/${id}`, { method: "PUT", body: input, token }),
    onSuccess: (entry) => {
      client.setQueryData(vaultKeys.entry(who, entry._id), entry);
      refreshLists();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/entries/${id}`, { method: "DELETE", token }),
    onSuccess: (_, id) => {
      // Marked out of date but not asked for again now: the entry page is still showing it
      // while it moves on. Opening the old address later asks again and gets "doesn't exist".
      void client.invalidateQueries({ queryKey: vaultKeys.entry(who, id), refetchType: "none" });
      refreshLists();
    },
  });

  return { create, update, remove };
}

/** "1 entry", "3 entries". */
export const entryCount = (n: number) => `${n} ${n === 1 ? "entry" : "entries"}`;
