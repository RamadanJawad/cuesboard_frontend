# CueBoard

A Vue 3 multi-page tournament experience for the Home, Live, Tournaments, and Tournament Details screens. It uses a shared design system, a persistent light/dark theme switch, and a Vuex-powered tournament discovery feature.

## Run locally

```bash
npm install
npm run dev
```

Build for production with `npm run build`.

## Configuration

Copy `.env.example` to `.env` to configure where tournament data comes from. Mock data is enabled by default; set `VITE_USE_MOCK_API=false` and provide `VITE_API_BASE_URL` to use a backend.

## Project notes

- [API contract](./api.md) documents the tournament service and mock-data contract.
