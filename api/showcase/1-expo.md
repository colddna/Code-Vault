---
name: EXPO
description: React Native apps with Expo: screens, gestures, storage, notifications. (Built in CMMS.)
---

## Long press to mark a task done

tags: gesture, pressable, confirm

### Prompt

In my task row, add a long press gesture that asks "Mark as done?" before logging the task to History. A normal tap should still open the task.

### Notes

Pressable has both onPress and onLongPress, so one row can do two different things. Always confirm before changing data, so nobody marks something done by accident.

### Code

````tsx
<Pressable
  onPress={() => router.push(`/task/${task.id}`)}
  onLongPress={handleLongPress}
  delayLongPress={400}
  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
>
  <Text style={styles.title}>{task.name}</Text>
</Pressable>

function handleLongPress() {
  Alert.alert("Mark as done?", task.name, [
    { text: "Cancel", style: "cancel" },
    { text: "Yes", onPress: () => markDone(task.id) },
  ]);
}
````

## Save a list with AsyncStorage

tags: asyncstorage, persistence, storage

### Prompt

Save my equipment list on the device so it is still there after the app reloads. If nothing is saved yet, use the demo equipment.

### Notes

AsyncStorage only stores strings, so JSON.stringify on save and JSON.parse on load. Check the shape of what you load: old saves might not match the current type.

### Code

````ts
import AsyncStorage from "@react-native-async-storage/async-storage";

const EQUIPMENT_STORAGE_KEY = "equipmentList";

export async function loadEquipmentList(): Promise<Equipment[]> {
  try {
    const saved = await AsyncStorage.getItem(EQUIPMENT_STORAGE_KEY);
    if (saved !== null) {
      const parsed: unknown = JSON.parse(saved);
      if (isEquipmentList(parsed)) return parsed;
    }
  } catch (error) {
    console.warn("Couldn't load the equipment list:", error);
  }
  return EQUIPMENT; // first launch: demo data
}

export async function saveEquipmentList(list: Equipment[]) {
  await AsyncStorage.setItem(EQUIPMENT_STORAGE_KEY, JSON.stringify(list));
}
````

## Daily reminder notification

tags: notifications, permissions, android

### Prompt

Add a Reminders switch in Settings. When it is turned on, ask for notification permission, then schedule a daily reminder at the time I pick. Turning it off cancels everything.

### Notes

On Android 13+, create a notification channel before asking for permission or the prompt may not show. Give each reminder a fixed identifier so you never schedule duplicates.

### Code

````ts
import * as Notifications from "expo-notifications";

export async function turnOnReminders(time: { hour: number; minute: number }) {
  await Notifications.setNotificationChannelAsync("reminders", {
    name: "Reminders",
    importance: Notifications.AndroidImportance.HIGH,
  });

  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") return false;

  await Notifications.scheduleNotificationAsync({
    identifier: "daily-tasks",
    content: { title: "CMMS", body: "Time to check your daily tasks." },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: time.hour,
      minute: time.minute,
      channelId: "reminders",
    },
  });
  return true;
}
````
