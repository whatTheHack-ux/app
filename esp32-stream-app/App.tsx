import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import StreamScreen from './src/screens/StreamScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="light" />
        <Stack.Navigator
          initialRouteName="Stream"
          screenOptions={{
            headerStyle: { backgroundColor: '#0a0a0b' },
            headerTintColor: '#22d3ee',
            headerTitleStyle: { fontWeight: '600' },
          }}
        >
          <Stack.Screen 
            name="Stream" 
            component={StreamScreen}
            options={{ title: 'ESP32-S3 Stream' }}
          />
          <Stack.Screen 
            name="Settings" 
            component={SettingsScreen}
            options={{ title: 'Einstellungen' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
