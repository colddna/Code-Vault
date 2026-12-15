"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import { useRef } from "react";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Topic } from "@code-vault/shared";
import { useTopicActions } from "@/lib/vault";
import { TopicItem } from "./TopicItem";
import styles from "./KnowledgePanel.module.css";

type Props = {
  topics: Topic[];
  expanded: string[];
  onToggle: (id: string) => void;
  canEdit: boolean;
};

// Topics only move up and down.
const upAndDownOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/**
 * The sidebar's topic list. Logged-in users can reorder it by dragging a topic's handle
 * (mouse or touch), or from the keyboard: Space or Enter on the handle picks it up, the arrow
 * keys move it, Space or Enter drops it, Esc puts it back. The new order is saved to the API.
 */
export function SortableTopics({ topics, expanded, onToggle, canEdit }: Props) {
  const { reorder } = useTopicActions();
  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so a plain click on the handle does nothing.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const nameOf = (id: string | number) => topics.find((t) => t._id === id)?.name ?? "Topic";
  const positionOf = (id: string | number) => topics.findIndex((t) => t._id === id) + 1;

  // What a screen reader says while a topic is moved. A move is only announced when the spot
  // changes, so "Picked up …" isn't replaced at once by the topic hovering over its own place.
  const lastSpot = useRef<string | number | null>(null);
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      lastSpot.current = active.id;
      return `Picked up ${nameOf(active.id)}. Position ${positionOf(active.id)} of ${topics.length}.`;
    },
    onDragOver: ({ active, over }) => {
      if (!over || over.id === lastSpot.current) return undefined;
      lastSpot.current = over.id;
      return `${nameOf(active.id)} moved to position ${positionOf(over.id)} of ${topics.length}.`;
    },
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} dropped at position ${positionOf(over.id)} of ${topics.length}.` : undefined,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled. It is back where it was.`,
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const ids = topics.map((t) => t._id);
    reorder.mutate(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  }

  const list = (
    <ul className={styles.topicList}>
      {topics.map((t) => (
        <TopicItem key={t._id} topic={t} open={expanded.includes(t._id)} onToggle={() => onToggle(t._id)} canEdit={canEdit} />
      ))}
    </ul>
  );

  // Guests only read: no handles, nothing to drag.
  if (!canEdit) return list;

  return (
    <>
      <DndContext
        id="topic-order"
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[upAndDownOnly]}
        onDragStart={() => reorder.reset()}
        onDragEnd={onDragEnd}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "To move this topic, press Space or Enter, move it with the up and down arrow keys, then press Space or Enter to drop it, or Esc to cancel.",
          },
        }}
      >
        <SortableContext items={topics.map((t) => t._id)} strategy={verticalListSortingStrategy}>
          {list}
        </SortableContext>
      </DndContext>
      {reorder.isError && (
        <p className={styles.note} role="alert">
          Couldn&apos;t save the new order: {reorder.error.message}
        </p>
      )}
    </>
  );
}
