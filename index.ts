// react-native-gesture-handler must be imported first so its native handlers
// are installed before any screen mounts (used by the canvas from Phase 2).
import 'react-native-gesture-handler';

import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
