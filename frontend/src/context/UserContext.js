import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setApiUserId } from '../api/client';

const ACTIVE_USER_KEY = 'active_user_id';

export const DEFAULT_USERS = [
  { id: 1, name: 'Sarah', email: 'sarah@mytasks.local', color: '#1E88E5' },
  { id: 2, name: 'Youssef', email: 'youssef@mytasks.local', color: '#2E9E4F' },
  { id: 3, name: 'Amira', email: 'amira@mytasks.local', color: '#8E24AA' },
];

const COLORS = ['#1E88E5', '#2E9E4F', '#8E24AA'];

const UserContext = createContext();

export function UserProvider({ children }) {
  const [users, setUsers] = useState(DEFAULT_USERS);
  const [currentUser, setCurrentUser] = useState(DEFAULT_USERS[0]);
  const [userReady, setUserReady] = useState(false);

  useEffect(() => {
    (async () => {
      let list = DEFAULT_USERS;
      try {
        const remote = await api.users();
        if (Array.isArray(remote) && remote.length > 0) {
          list = remote.map((u, idx) => ({ ...u, color: COLORS[idx % COLORS.length] }));
          setUsers(list);
        }
      } catch {}

      try {
        const savedId = await AsyncStorage.getItem(ACTIVE_USER_KEY);
        const found = list.find((u) => String(u.id) === String(savedId)) || list[0];
        setApiUserId(found.id);
        setCurrentUser(found);
      } finally {
        setUserReady(true);
      }
    })();
  }, []);

  const switchUser = useCallback(async (user) => {
    setApiUserId(user.id);
    setCurrentUser(user);
    await AsyncStorage.setItem(ACTIVE_USER_KEY, String(user.id));
  }, []);

  return (
    <UserContext.Provider value={{ users, currentUser, userReady, switchUser }}>
      {children}
    </UserContext.Provider>
  );
}

export const useUser = () => useContext(UserContext);
