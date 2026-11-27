import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '../screens/HomeScreen';
import TaskListScreen from '../screens/TaskListScreen';
import TaskDetailScreen from '../screens/TaskDetailScreen';
import TaskFormScreen from '../screens/TaskFormScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const ICONS = {
  Accueil: 'home-outline', Tâches: 'checkbox-outline',
  Ajouter: 'add-circle-outline', Profil: 'person-outline',
};

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#1E88E5',
        tabBarIcon: ({ color, size }) => <Ionicons name={ICONS[route.name]} size={size} color={color} />,
      })}
    >
      <Tab.Screen name="Accueil" component={HomeScreen} />
      <Tab.Screen name="Tâches" component={TaskListScreen} />
      <Tab.Screen
        name="Ajouter"
        component={TaskFormScreen}
        options={({ navigation }) => ({
          headerShown: true,
          title: 'Ajouter une tâche',
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={{ width: 56, alignItems: 'center' }}
            >
              <Ionicons name="arrow-back" size={24} color="#222" />
            </TouchableOpacity>
          ),
        })}
      />
      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="Détails" component={TaskDetailScreen} options={{ title: "Détails d'une tâche" }} />
        <Stack.Screen name="Formulaire" component={TaskFormScreen} options={{ title: 'Modifier une tâche' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
