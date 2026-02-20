# ElevenLabs Voice Upgrade Plan

## Current State

The voice call system currently uses **Amazon Polly (Polly.Joanna-Neural)** via Twilio's `<Say>` TwiML tag. This means:

- Twilio handles text-to-speech at runtime
- No pre-generation of audio files
- Voice quality is good but not premium

## Goal

Upgrade to **ElevenLabs** for premium, natural-sounding AI voices while maintaining reliability.

---

## Technical Challenges

### 1. Twilio TwiML Limitations

- `<Say>` only supports Twilio's built-in voices (Polly, Google, etc.)
- ElevenLabs is NOT a native Twilio voice provider
- To use ElevenLabs, we must use `<Play>` with a URL to an audio file

### 2. Audio File Hosting

- ElevenLabs returns audio as MP3 buffer
- We need a way to serve this audio via HTTP URL
- Twilio must be able to fetch the audio URL during the call

### 3. Latency Concerns

- Current flow: Twilio generates speech instantly via `<Say>`
- ElevenLabs flow: Generate audio → Store → Return URL → Twilio fetches → Plays
- Added latency could make conversations feel slow

---

## Implementation Options

### Option A: Upload to MinIO/S3 (Recommended)

**Flow:**

1. Generate text response
2. Call ElevenLabs API → Get MP3 buffer
3. Upload MP3 to MinIO (already configured in .env)
4. Return TwiML with `<Play>{minio_url}</Play>`

**Pros:**

- Reliable, scalable storage
- Audio files can be cached/reused
- MinIO is already configured

**Cons:**

- Added latency (~500-1000ms)
- Requires MinIO to be publicly accessible or use signed URLs

### Option B: Direct Audio Streaming Endpoint

**Flow:**

1. Create `/api/audio/:id` endpoint
2. On call, generate unique ID, store text in Redis
3. Return TwiML with `<Play>/api/audio/{id}</Play>`
4. When Twilio fetches URL, generate audio on-the-fly and stream

**Pros:**

- No storage needed
- Simpler infrastructure

**Cons:**

- Audio generated twice if Twilio retries
- Server must be publicly accessible
- Higher CPU load during calls

### Option C: Hybrid Approach (Best)

**Flow:**

1. Pre-cache common phrases (greetings, fallbacks)
2. For dynamic responses:
   - Generate audio with ElevenLabs
   - Store in MinIO with short TTL
   - Return URL
3. Use Polly as fallback if ElevenLabs fails

**Pros:**

- Fast for common phrases (cached)
- Premium voice for all responses
- Graceful degradation

---

## Recommended Implementation Plan

### Phase 1: Audio Storage Setup

1. Create audio storage service using MinIO
2. Add audio controller for serving files
3. Test audio upload/retrieval

### Phase 2: TwiML Generator Update

1. Modify `generateTwiml()` to support audio URLs
2. Add `generateTwimlWithAudio()` method
3. Keep original method as fallback

### Phase 3: Voice Service Integration

1. Create `VoiceService` that orchestrates:
   - Text generation
   - ElevenLabs TTS
   - Audio storage
   - URL generation
2. Integrate into webhook handlers

### Phase 4: Caching Layer

1. Cache common phrases in MinIO
2. Add cache lookup before generation
3. Implement cache warming on startup

### Phase 5: Fallback & Monitoring

1. If ElevenLabs fails → use Polly
2. Add metrics for TTS latency
3. Add alerts for failures

---

## Files to Modify/Create

### New Files:

- `apps/api-gateway/src/audio/audio.controller.ts` - Serve audio files
- `apps/api-gateway/src/audio/audio.service.ts` - Audio storage/retrieval
- `apps/api-gateway/src/audio/audio.module.ts` - Module definition
- `apps/api-gateway/src/voice/voice.service.ts` - Orchestrate TTS flow

### Modified Files:

- `apps/api-gateway/src/webhooks/webhooks.service.ts` - Use new voice service
- `apps/api-gateway/src/app.module.ts` - Import new modules
- `apps/api-gateway/src/main.ts` - Potentially add static file serving

---

## Configuration Changes

### .env additions:

```env
# ElevenLabs Voice Settings
ELEVENLABS_VOICE_ID="XrExE9yKIg1WjnnlVkGX"  # Already set (Matilda)
ELEVENLABS_MODEL="eleven_turbo_v2_5"         # Low latency model
VOICE_CACHE_ENABLED="true"
VOICE_CACHE_TTL="3600"                       # 1 hour

# Audio serving
AUDIO_BASE_URL="https://your-public-url.com/api/audio"
```

---

## Estimated Impact

| Metric           | Before (Polly)  | After (ElevenLabs)       |
| ---------------- | --------------- | ------------------------ |
| Voice Quality    | Good            | Excellent (more natural) |
| Initial Response | ~100ms          | ~500-1000ms              |
| Cached Response  | N/A             | ~200ms                   |
| Cost per minute  | ~$0.01 (Twilio) | ~$0.05 (ElevenLabs)      |

---

## Rollback Plan

If issues arise:

1. Set `USE_ELEVENLABS=false` in .env
2. System falls back to Polly automatically
3. No code changes needed

---

## Questions Before Proceeding

1. **Public URL**: Is there a public URL where Twilio can reach your API? (ngrok for dev?)
2. **MinIO Access**: Is MinIO publicly accessible, or should we use signed URLs?
3. **Voice Selection**: Keep Matilda (XrExE9yKIg1WjnnlVkGX) or choose another?
4. **Latency Tolerance**: Is 500-1000ms additional latency acceptable?

---

## Next Steps

After you confirm the approach:

1. I'll implement Phase 1 (Audio Storage)
2. Test audio upload/retrieval
3. Proceed with Phase 2-5
