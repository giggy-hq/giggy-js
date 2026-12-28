# Changelog

## 0.2.4

- Fix `speech.create()` for Batch and Fast. The API answers with a redirect to the finished audio, which versions 0.2.1 to 0.2.3 rejected. Versions 0.2.0 and earlier followed it and sent the API key to the storage host that serves the audio.
- Download the audio in a separate request that never carries the API key, and refuse audio URLs that are not HTTPS.

## 0.2.3

- Correct the README: Batch and Fast transcription both use credits and accept recordings from 0.5 seconds to 12 hours.
- Point repository links to the giggy-hq organization.
- No code changes.

## 0.2.1

- Add `connect()` and `close()` for preconnection and managed, non-billable health heartbeats.
- Use a client-owned HTTP pool with 60-second idle retention; preserve progressive audio and no paid-request replay.
- Stop connection work on close and reject HTTP redirects rather than replaying requests.

## 0.2.0

- Use api.giggy.ai as the default API origin; preserve legacy API compatibility. Live STT uses one authenticated WebSocket with binary PCM, explicit stop, fenced final events and canonical result verification. Server-assigned live IDs replace clientRequestId; recorded-file SSE remains explicit. No automatic replay or fallback.

## 0.1.1

### Documentation

- Clarify authenticated account voice discovery and the `voices[].voice_id` UUID.
- Improve the install-first Node.js and TypeScript quick start.
- Link the SDK to canonical Giggy examples, MCP, and Python repositories.

## 0.1.0

Initial public Giggy JavaScript/TypeScript SDK release.

### Features

- Native Giggy text-to-speech client
- Batch speech generation
- Fast speech generation
- Progressive PCM streaming
- TypeScript declarations
- Automatic idempotency keys for non-streaming requests
- AbortSignal support
- Structured HTTP API errors

### Requirements

- Node.js 22 or newer
- Giggy API key
- Giggy voice UUID

### Notes

- Streaming requests do not use idempotency headers.
- The SDK does not automatically retry synthesis requests.
- The SDK is intended for server-side use.
