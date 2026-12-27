import React, { useMemo } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type Theme as NavigationTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import type { RootStackParamList } from './src/navigation/types';
import EditorScreen from './src/screens/EditorScreen';
import HomeScreen from './src/screens/HomeScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { useEditorStore } from './src/store/useEditorStore';
import { getTheme } from './src/theme';

const defaultGlobalErrorHandler = ErrorUtils.getGlobalHandler();
ErrorUtils.setGlobalHandler((error, isFatal) => {
  console.error('[ToonStudio] Unhandled JavaScript error', error, { isFatal });
  defaultGlobalErrorHandler(error, isFatal);
});

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * ToonStudio root.
 *
 *  GestureHandlerRootView  -> required by react-native-gesture-handler (canvas)
 *  SafeAreaProvider        -> safe-area insets (status bar, notch, gesture bar)
 *  NavigationContainer     -> native stack: Home -> Editor / Settings
 *
 * The icon font is bundled in the APK and loaded through expo-font so the very
 * first frame already shows icons (no fallback glyph boxes).
 */
export default function App() {
  const themeMode = useEditorStore((s) => s.settings.theme);
  const theme = useMemo(() => getTheme(themeMode), [themeMode]);
  const [fontsLoaded, fontError] = useFonts(MaterialCommunityIcons.font);

  const navigationTheme = useMemo<NavigationTheme>(() => {
    const base = theme.mode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: theme.mode === 'dark',
      colors: {
        ...base.colors,
        primary: theme.accent,
        background: theme.background,
        card: theme.panel,
        text: theme.text,
        border: theme.border,
        notification: theme.accent,
      },
    };
  }, [theme]);

  // Rendering even if font loading failed is safer than blocking forever.
  const ready = fontsLoaded || fontError !== null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.background }}>
      <SafeAreaProvider>
        {ready ? (
          <NavigationContainer theme={navigationTheme}>
            <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
            <Stack.Navigator
              initialRouteName="Home"
              screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
                contentStyle: { backgroundColor: theme.background },
              }}
            >
              <Stack.Screen name="Home" component={HomeScreen} />
              <Stack.Screen name="Editor" component={EditorScreen} options={{ animation: 'fade_from_bottom' }} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
            </Stack.Navigator>
          </NavigationContainer>
        ) : (
          <View style={{ flex: 1, backgroundColor: theme.background }} />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
