import { StatusBar } from 'expo-status-bar';
import { UserProvider } from './src/context/UserContext';
import { TasksProvider } from './src/context/TasksContext';
import AppNavigator from './src/navigation/AppNavigator';
import { ReminderManager } from './src/utils/reminders';

export default function App() {
  return (
    <UserProvider>
      <TasksProvider>
        <StatusBar style="dark" />
        <ReminderManager />
        <AppNavigator />
      </TasksProvider>
    </UserProvider>
  );
}
