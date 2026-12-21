import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MainMenu from './screens/MainMenu';
import GameScreen from './screens/GameScreen';
import PanoGameScreen from './screens/PanoGameScreen';
import AiDuel from './screens/AiDuel';
import Licences from './screens/Licences';
import { RootStackParamList } from './navigation/navigationTypes';
import { initAppCheck } from './services/leaderAuthUtils';

const Stack = createNativeStackNavigator<RootStackParamList>();

const App: React.FC = () => {
  useEffect(() => {
    initAppCheck();
  }, []);

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="MainMenu"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: '#121212' },
        }}
      >
        <Stack.Screen name="MainMenu" component={MainMenu} />
        <Stack.Screen name="Game" component={GameScreen} />
        <Stack.Screen name="PanoGame" component={PanoGameScreen} />
        <Stack.Screen name="AiDuel" component={AiDuel} />
        <Stack.Screen name="Licences" component={Licences} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;
