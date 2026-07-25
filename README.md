# Accounting Client

A modern React Native mobile app for accounting platform clients, built with Expo SDK 52, Expo Router, TypeScript, and NativeWind.

## Features

- **Invite-only authentication** via deep links (`accountingapp://invite?token=xyz123`)
- **4-digit PIN + Biometric** unlock for returning sessions
- **Three expense capture modes**: Camera/Receipt, Voice Note, Manual Entry
- **Expense history** with status filters (Pending, Approved, Flagged)
- **Accountant messaging** with threaded comments and system alerts
- **Client profile** with accountant contact shortcuts and app settings

## Quick Start

```bash
npm install
npm start
```

Press `i` for iOS simulator, `a` for Android emulator, or scan the QR code with Expo Go.

## Demo Login

On the restricted access screen, tap **"Demo: Use sample invite (xyz123)"** or open:

```
accountingapp://invite/xyz123
```

Valid demo tokens: `xyz123`, `demo456`

## Deep Linking

| Platform | URL |
|----------|-----|
| Custom scheme | `accountingapp://invite/xyz123` |
| Universal Link | `https://accounting.example.com/invite/xyz123` |

## Tech Stack

- Expo SDK 52 + Expo Router 4
- TypeScript
- NativeWind 4 (Tailwind CSS)
- Zustand (state + AsyncStorage persistence)
- Lucide React Native icons
- expo-camera, expo-image-picker, expo-av, expo-haptics, expo-local-authentication

## Project Structure

```
app/
  (tabs)/          # Main tab navigation
    index.tsx      # Home / Capture Hub
    expenses.tsx   # Expense history
    messages.tsx   # Accountant chat
    profile.tsx    # Settings
  invite/          # Deep link auth flow
  unlock.tsx       # PIN/biometric unlock
components/        # Reusable UI & capture modes
store/             # Zustand global state
lib/               # Mock API & utilities
types/             # TypeScript definitions
```
