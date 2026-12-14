"use client";

// Topics and entry lists, for a logged-in user (their own vault) or a guest (the showcase,
// through the read-only /api/public routes). Every page and the sidebar read them from here,
// so one change (a new topic, a rename) shows everywhere at once.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EntryCard, Topic, TopicCreateInput, TopicUpdateInput } from "@code-vault/shared";
import { apiFetch } from "./api";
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

/** Add, rename and delete topics (logged-in users only). Each refreshes the lists that changed. */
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

  return { create, update, remove };
}

/** "1 entry", "3 entries". */
export const entryCount = (n: number) => `${n} ${n === 1 ? "entry" : "entries"}`;
