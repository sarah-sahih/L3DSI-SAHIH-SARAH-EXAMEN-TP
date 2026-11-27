import { AppState } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { api, setApiUserId } from '../api/client';
import { useUser } from './UserContext';

const TasksContext = createContext();

const cacheKey = (userId) => `tasks_cache_user_${userId}`;
const queueKey = (userId) => `tasks_pending_operations_user_${userId}`;

function localId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function TasksProvider({ children }) {
  const { currentUser, userReady } = useUser();
  const userId = currentUser.id;

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const tasksRef = useRef([]);
  const queueRef = useRef([]);
  const syncingRef = useRef(false);
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const persist = useCallback(async (list, targetUserId = userIdRef.current) => {
    await AsyncStorage.setItem(cacheKey(targetUserId), JSON.stringify(list));
    if (userIdRef.current === targetUserId) {
      tasksRef.current = list;
      setTasks(list);
    }
  }, []);

  const saveQueue = useCallback(async (queue, targetUserId = userIdRef.current) => {
    await AsyncStorage.setItem(queueKey(targetUserId), JSON.stringify(queue));
    if (userIdRef.current === targetUserId) {
      queueRef.current = queue;
      setPendingCount(queue.length);
    }
  }, []);

  const enqueue = useCallback(async (operation) => {
    await saveQueue([...queueRef.current, operation], userIdRef.current);
  }, [saveQueue]);

  const mergePending = useCallback((serverTasks, queue) => {
    let merged = [...serverTasks];
    for (const operation of queue) {
      if (operation.type === 'create') {
        if (!merged.some((task) => task.id === operation.localTask.id)) {
          merged.unshift(operation.localTask);
        }
      } else if (operation.type === 'update') {
        merged = merged.map((task) => (
          task.id === operation.taskId ? { ...task, ...operation.data } : task
        ));
      } else if (operation.type === 'delete') {
        merged = merged.filter((task) => task.id !== operation.taskId);
      }
    }
    return merged;
  }, []);

  const syncQueue = useCallback(async () => {
    const targetUserId = userIdRef.current;
    if (syncingRef.current || queueRef.current.length === 0) return;
    syncingRef.current = true;
    setApiUserId(targetUserId);
    const serverIds = new Map();

    try {
      while (queueRef.current.length > 0 && userIdRef.current === targetUserId) {
        let [operation, ...remaining] = queueRef.current;
        const resolvedId = serverIds.get(operation.taskId) || operation.taskId;

        if (operation.type === 'create') {
          const created = await api.create(operation.data);
          serverIds.set(operation.localTask.id, created.id);
          remaining = remaining.map((op) => (
            op.taskId === operation.localTask.id ? { ...op, taskId: created.id } : op
          ));
          await persist(
            tasksRef.current.map((task) => (task.id === operation.localTask.id ? created : task)),
            targetUserId,
          );
        } else if (operation.type === 'update') {
          await api.update(resolvedId, operation.data);
        } else {
          await api.remove(resolvedId);
        }
        await saveQueue(remaining, targetUserId);
      }
    } catch (e) {
      console.log('Synchronisation interrompue, actions conservées localement');
    } finally {
      syncingRef.current = false;
    }
  }, [persist, saveQueue]);

  const refresh = useCallback(async () => {
    const targetUserId = userIdRef.current;
    setApiUserId(targetUserId);
    await syncQueue();
    if (userIdRef.current !== targetUserId) return;
    try {
      const serverTasks = await api.list();
      if (userIdRef.current !== targetUserId) return;
      await persist(mergePending(serverTasks, queueRef.current), targetUserId);
    } catch (e) {
      console.log('API indisponible, cache local utilisé');
    }
  }, [mergePending, persist, syncQueue]);

  // Charge l'espace (cache + file hors-ligne) dès que l'utilisateur actif change
  useEffect(() => {
    if (!userReady) return;
    let cancelled = false;
    setApiUserId(userId);
    setLoading(true);
    syncingRef.current = false;

    (async () => {
      try {
        const [cached, queued] = await Promise.all([
          AsyncStorage.getItem(cacheKey(userId)),
          AsyncStorage.getItem(queueKey(userId)),
        ]);
        if (cancelled) return;
        const cachedTasks = cached ? JSON.parse(cached) : [];
        const pending = queued ? JSON.parse(queued) : [];
        tasksRef.current = cachedTasks;
        queueRef.current = pending;
        setTasks(cachedTasks);
        setPendingCount(pending.length);
      } catch (e) {
        console.log('Impossible de charger les données locales');
      } finally {
        if (!cancelled) setLoading(false);
      }
      if (!cancelled) refresh();
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, userReady, refresh]);

  useEffect(() => {
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const networkSubscription = NetInfo.addEventListener((state) => {
      if (state.isConnected) refresh();
    });
    return () => {
      appStateSubscription.remove();
      networkSubscription();
    };
  }, [refresh]);

  const addTask = async (data) => {
    const localTask = {
      ...data,
      user_id: userIdRef.current,
      id: localId(),
      created_at: new Date().toISOString(),
    };
    await persist([localTask, ...tasksRef.current]);
    await enqueue({ type: 'create', localTask, data });
    syncQueue();
  };

  const updateTask = async (id, data) => {
    await persist(tasksRef.current.map((task) => (
      task.id === id ? { ...task, ...data } : task
    )));
    await enqueue({ type: 'update', taskId: id, data });
    syncQueue();
  };

  const deleteTask = async (id) => {
    await persist(tasksRef.current.filter((task) => task.id !== id));
    await enqueue({ type: 'delete', taskId: id });
    syncQueue();
  };

  const addComment = async (taskId, body) => {
    const comment = await api.addComment(taskId, body);
    await persist(tasksRef.current.map((task) => (
      task.id === taskId ? { ...task, comments: [comment, ...(task.comments || [])] } : task
    )));
    return comment;
  };

  const stats = {
    total: tasks.length,
    done: tasks.filter((t) => t.status === 'terminee').length,
    todo: tasks.filter((t) => t.status === 'a_faire').length,
  };

  return (
    <TasksContext.Provider value={{ tasks, loading, pendingCount, stats, refresh, addTask, updateTask, deleteTask, addComment }}>
      {children}
    </TasksContext.Provider>
  );
}

export const useTasks = () => useContext(TasksContext);
