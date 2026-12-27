# ToonStudio — Phase 1

OpenToonz se inspired, **100% offline** Android-only 2D frame-by-frame animation studio.
Yeh repository abhi **Phase 1** par hai: project scaffold + Home screen (project manager) + offline storage + data model.

> **Stack:** React Native + TypeScript (strict), **Expo SDK 50** (`~50.0.21`) + **React Native 0.73.6** + **React 18.2.0**, dev client.
> Saare native packages Expo SDK 50 ke `bundledNativeModules` versions ke saath pinned hain (Skia `0.1.221`, Reanimated `~3.6.2`, gesture-handler `~2.14.0`, MMKV `^2.12.2`, etc.).

---

## Phase 1 me kya kaam karta hai

- **Project scaffold** — Expo config (`app.json`), entry point, navigation stack (`Home → Editor → Settings`), theme-aware StatusBar, bundled MaterialCommunityIcons font.
- **HomeScreen (project manager)**
  - 2-column project grid — cover placeholder, frame count badge, FPS, resolution, last edited time.
  - **New Project**: naam, resolution preset (HD 1280×720, Full HD 1920×1080, Square 1080×1080, Vertical 720×1280, ya Custom 64–4096 px), FPS **12 / 24**.
  - **Rename**, **Duplicate** (naya id ke saath poori frames/layers/strokes copy), **Delete** (confirm dialog ke saath; project folder permanently delete).
  - Empty state, busy states, Hinglish toast messages, poore custom dark/light themed modals (Android me `Alert.prompt` nahi hota).
- **Data model** (`src/types/index.ts`) — `Project → Frame → Layer → Stroke`; strokes plain vector JSON (`tool`, `color`, `size`, `opacity`, `points`) hain.
- **Offline storage**
  - **MMKV v2** (`new MMKV({ id: 'toonstudio' })`) — fast project index (Home grid) + app settings.
  - **expo-file-system v16 (SDK 50 legacy string-URI API)** — `documentDirectory`, `makeDirectoryAsync`, `writeAsStringAsync`, `readAsStringAsync`, `getInfoAsync`, `deleteAsync`. Har project disk par `<documents>/projects/<id>/` folder me:
    ```
    projects/<projectId>/
      project.json          # poora vector document (source of truth)
      frames/               # frame thumbnails (Phase 2/3 me use hoga)
      rasters/              # paint-bucket fills (Phase 2)
      exports/              # GIF / MP4 / ZIP exports (Phase 5)
    ```
  - Corrupt / hand-edited `project.json` ke liye defensive normalisation.
- **Theme** — OpenToonz-jaisa dark default (`#1E1E1E` bg, `#2D2D2D` panel, `#FF6B35` accent) + light theme. `SettingsScreen` me theme toggle live hai aur MMKV me persist hota hai.
- **EditorScreen (Phase 1 preview)** — project ko disk se load karke details dikhata hai; yeh prove karta hai ki create → save → reload pipeline kaam kar raha hai. Asli canvas Phase 2 me aayega.

### Abhi kya nahi hai (agle phases)

| Phase | Scope | Status |
|-------|-------|--------|
| **1** | Scaffold + Home + storage + types | ✅ Yeh code |
| **2** | Canvas (Skia) + drawing tools + Toolbar + onion skin + undo/redo | ⏳ `next` ka wait |
| **3** | Timeline (thumbnails, add/duplicate/delete/reorder frames) + playback | ⏳ |
| **4** | Layers panel + auto-save + Settings controls | ⏳ |
| **5** | Export — MP4, GIF, PNG sequence ZIP | ⏳ |

`package.json` me poori stack ke packages pehle se pinned hain (SDK 50 compatible: Skia, Reanimated, gesture-handler, MMKV, gifenc, fflate, etc.) taaki aage ke phases me sirf code add karna pade — dobara dependency setup na karna pade. `babel.config.js` me `react-native-reanimated/plugin` last plugin ke roop me add hai (Reanimated 3.6 ke liye zaroori).

---

## Requirements

- Node.js 18 LTS ya newer (20 LTS recommended) aur npm
- **Android Studio / Android SDK** — SDK Platform 34, Build-Tools 34, NDK 25.1.x; aur **JDK 17** (`JAVA_HOME` set ho)
- Android phone (USB debugging on) ya emulator — **Android 10+ (API 29+)**
- Phone aur computer same Wi-Fi par (dev server ke liye)

> **Expo Go me nahi chalega.** Is stack me native modules hain (MMKV v2, Skia, Reanimated 3, gesture-handler), isliye `npx expo run:android` se apna **dev build** banana zaroori hai (`expo-dev-client` dependency me shamil hai).

---

## Setup & Run

```bash
cd toonstudio
npm install
npx expo install --check
npx expo run:android
```

- `npx expo install --check` versions ko installed Expo SDK ke saath verify karta hai. Agar koi mismatch dikhe to `npx expo install --fix` chalayein.
- `npx expo run:android` pehli baar `android/` native project generate karta hai, Gradle build chalata hai aur connected device/emulator par install karta hai (phone unlock + USB debugging on rakhein).
- Pehli build ke baad, sirf JS/TS code change karte waqt:
  ```bash
  npx expo start --dev-client
  ```
  (ya `npm start`) aur app me dev server se connect karein. Native/config change par dobara `npx expo run:android`.

Typecheck:

```bash
npm run typecheck
```

---

## Project structure

```
toonstudio/
├── App.tsx                      # GestureHandlerRootView + SafeAreaProvider + NavigationContainer + theme
├── index.ts                     # registerRootComponent (gesture-handler import sabse pehle)
├── app.json                     # Expo config: Android package, API 29+, permissions (READ_MEDIA_IMAGES, WRITE_EXTERNAL_STORAGE)
├── babel.config.js              # babel-preset-expo + react-native-reanimated/plugin (last)
├── package.json / tsconfig.json / .npmrc / .gitignore
└── src/
    ├── navigation/types.ts      # RootStackParamList: Home, Editor, Settings
    ├── screens/
    │   ├── HomeScreen.tsx       # Project grid, new / rename / duplicate / delete
    │   ├── EditorScreen.tsx     # Phase 1 preview (Phase 2 me canvas aayega)
    │   └── SettingsScreen.tsx   # Theme toggle (baaki settings controls Phase 4 me)
    ├── components/
    │   └── Segmented.tsx        # Reusable segmented chip row (aage ke phases me use hoga)
    ├── store/
    │   ├── useProjectStore.ts   # Project index, CRUD + duplicate (zustand)
    │   └── useEditorStore.ts    # Persisted settings slice (theme abhi live hai)
    ├── utils/
    │   ├── storage.ts           # expo-file-system v16 (legacy API) + MMKV v2 + normalisation
    │   ├── factories.ts         # Layer / Frame / clone factories (immutable helpers)
    │   └── id.ts                # uid + safeFileName
    ├── theme/index.ts           # DARK_THEME / LIGHT_THEME
    └── types/index.ts           # Project, Frame, Layer, Stroke, ProjectMeta, AppSettings + constants
```

---

## Data model

```ts
Project { id, name, width, height, fps: 12 | 24, createdAt, updatedAt, frames: Frame[] }
Frame   { id, layers: Layer[] }
Layer   { id, name, visible, locked, strokes: Stroke[] }
Stroke  { id, tool: 'brush'|'eraser'|'line'|'rect'|'circle', color, size, opacity, points: {x,y}[] }
```

Har layer ke strokes plain vector JSON hain — koi raster bitmap nahi. `Frame.id`, `Layer.id` aur `Stroke.id` project ke andar unique rehte hain.

`ProjectMeta` (MMKV index me) — `id, name, width, height, fps, createdAt, updatedAt, frameCount, coverUri?`.

**Storage rule:** MMKV sirf chhota index + settings rakhta hai. Project ka asli data hamesha `project.json` me hota hai, isliye project folder copy/backup karna aasan hai.

Constants (`src/types/index.ts`): `MAX_UNDO_STEPS = 50`, `ONION_PREV_MAX = 3`, `ONION_NEXT_MAX = 1`, `ONION_OPACITY = 0.3`, `AUTOSAVE_INTERVAL_SEC = 30`, canvas size 64–4096 px.

---

## Android config (`app.json`)

- `android.package`: `com.toonstudio.app`, `versionCode: 1`, `minSdkVersion: 29` (`expo-build-properties` plugin se).
- `orientation: "default"` — portrait/landscape dono support (Phase 2 me toolbar bottom/top switch karega), `userInterfaceStyle: "dark"`.
- `android.permissions`: `READ_MEDIA_IMAGES`, `WRITE_EXTERNAL_STORAGE`. (Expo config isme `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` aur `INTERNET` manifest entries khud bhi jod deta hai — `expo config --type prebuild` me verify kiya gaya.)
- App ka apna data app-private documents directory me rehta hai — kisi storage permission ki zaroorat nahi padti; exports share sheet (`expo-sharing`) se bahar bheje jayenge (Phase 5).

---

## Verification (Phase 1)

- ✅ `tsc --noEmit` (TypeScript 5.3.3 strict, real SDK 50 package types: React 18.2, RN 0.73.6, navigation v6, expo-file-system 16.0.9, MMKV 2.12.2) — 0 errors
- ✅ Node par helpers test kiye gaye: `storage` (settings/index validation, save–load round trip, corrupt JSON normalisation, `bytesToBase64`, asset copy/delete, project delete), `factories` (clone/deep-copy), `uid`/`safeFileName` — storage tests me expo-file-system v16 + MMKV v2 ko in-memory mock kiya gaya tha
- ✅ `expo config --type prebuild` (Expo CLI 50.0.21) ne `app.json` + `expo-build-properties` plugin ko cleanly parse kiya; `package.json` ke saare native packages Expo SDK 50.0.21 ke `bundledNativeModules` versions se match karte hain
- ✅ Saare 27 MaterialCommunityIcons icon names v14 glyph map me valid
- ⚠️ Is build environment me Java/Gradle/Android SDK nahi tha, isliye **APK compile / on-device run verify nahi ho paya**. Pehli `npx expo run:android` build aapke machine par hogi; koi native/Gradle issue aaye to `npx expo prebuild --clean` try karein (details neeche).

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `Expo Go` me app crash / native module missing | `npx expo run:android` se dev build banayein; Expo Go use na karein |
| SDK / package version mismatch | `npx expo install --check` → phir `npx expo install --fix` |
| Gradle / CMake / NDK error | Android Studio → SDK Manager se SDK Platform 34, Build-Tools 34 aur NDK 25.1.x install karein; `JAVA_HOME` JDK 17 par set karein |
| `Unable to resolve module react-native-reanimated/plugin` | `npm install` poora hone ke baad Metro cache clear karein: `npx expo start --dev-client -c` (plugin `babel.config.js` ke last me hona chahiye) |
| Expo SDK 50 + naya Node/npm version conflict | Node 18 ya 20 LTS use karein; `npx expo install --check` chalayein |
| Native build weird fail ho raha hai | `npx expo prebuild --clean` phir `npx expo run:android` (custom native code abhi add nahi hua hai, isliye safe hai) |
| Device na mile | `adb devices` — USB debugging + "Allow USB debugging" accept karein; ya emulator start karein |
| Metro cache purana | `npx expo start --dev-client -c` |
| Settings / project list reset ho gayi | App data clear hua hoga (MMKV + documents folder); project files bhi usi app sandbox me hain |

Agar aap `android/` folder ko repo me commit nahi karna chahte (default `.gitignore` me ignored hai), to har fresh clone par `npx expo run:android` khud generate kar dega. Continuous native builds ke liye `npx expo prebuild --platform android` use kar sakte hain.

---

## License

MIT
