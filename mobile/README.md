# SiteLedger Mobile

Android app for contractors and site supervisors — Work Done Requests, Demand Requests, and GRNs. Expo + TypeScript + expo-router. See `docs/mobile/PROGRESS.md` at the repo root for the full phase plan.

## Run it

```bash
npm install
cp .env.example .env.local   # then edit EXPO_PUBLIC_API_URL — see the comments in .env.example
npx expo start
```

Press `a` to open on a connected Android device/emulator, or scan the QR code with Expo Go.

- **Android emulator**: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3001` (emulator's alias for your machine's `localhost`).
- **Physical device via Expo Go**: use your machine's LAN IP instead (e.g. `http://192.168.1.23:3001`), with the device on the same network as the backend.
- The backend must be running locally (`cd ../backend && npm run start:dev`) and reachable at that URL.

## Structure

- `src/app/` — file-based routes (expo-router). `_layout.tsx` is the root navigator; `(contractor)/` and `(supervisor)/` are role-gated route groups, each with its own tab layout.
- `src/store/` — Redux store: `authSlice` (token/user/bootstrap state) + the RTK Query `baseApi` reducer.
- `src/api/` — RTK Query endpoints (`baseApi`, `authApi`). Mirrors `frontend/lib/api/` conventions.
- `src/auth/secureStore.ts` — JWT + user persisted in `expo-secure-store` (Android/iOS only, not web).

## Status

Phase 2 (this scaffold): login, role-based navigation (contractor / site_supervisor / unsupported-role), API client wired to the backend's `/auth/login`. The contractor and supervisor screens are placeholders — the actual forms land in Phases 3 and 4.
