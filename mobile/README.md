# TaskTrack Mobile (React Native + Expo + TypeScript + Supabase)

Native Android & iOS mobile application for **TaskTrack**, built with **Expo**, **React Native**, **TypeScript**, **React Navigation**, **Zustand**, **Expo Notifications**, and **Supabase** (Auth, PostgreSQL, Storage, Realtime).

> The original Vite web application in the root directory is preserved intact as a backup.

## Setup

1. Copy `.env.example` to `.env` in `mobile/` and set:
   ```env
   EXPO_PUBLIC_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
   EXPO_PUBLIC_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
   ```
   *(Never put `service_role` or secret keys in `mobile/.env`.)*
2. Apply all 4 SQL migrations in `../supabase/migrations/` in Supabase SQL Editor (`001` through `004`).
3. Install dependencies and start Expo:
   ```bash
   cd mobile
   npm install
   npx expo start
   ```

## Builds (EAS)

Configured in [`eas.json`](file:///c:/Users/rpnis/OneDrive/Desktop/tasktrack/mobile/eas.json) and [`app.json`](file:///c:/Users/rpnis/OneDrive/Desktop/tasktrack/mobile/app.json):

- **Development build**: `npm run build:dev` (`eas build --profile development --platform all`)
- **Android APK (Preview / Internal)**: `npm run build:android:apk` (`eas build --profile preview --platform android`)
- **Android AAB (Play Store Production)**: `npm run build:android:aab` (`eas build --profile production --platform android`)
- **iOS Production Build**: `npm run build:ios` (`eas build --profile production --platform ios`)
