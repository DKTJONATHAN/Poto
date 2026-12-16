# Poto

**Just say it.**

Poto is a text-first social network built around thoughts and conversations rather than popularity metrics.

## Product principles

- Text-first posts with optional media.
- Replies and conversations are first-class.
- No likes, reposts, follower counts, trending charts, or popularity rankings.
- Chronological feeds with clear geographic scope.
- Country is chosen by the member; it is never inferred from IP.
- Initial-based avatars with automatically assigned colour backgrounds.
- No flags in the interface.

## Current build

This repository starts with a mobile-first React + TypeScript + Vite application. The current UI is a frontend preview with local sample posts and in-memory interactions. Authentication, persistent database storage, media uploads, real geographic feed ranking, and live messaging are not connected yet.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run typecheck
npm run build
```

## Stack

- React
- TypeScript
- Vite
- Lucide icons

Backend and deployment choices will be added deliberately as the product architecture is implemented.
