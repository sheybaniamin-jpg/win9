# Audio and Persian narration

## What plays in this build

- `public/audio/the-hollow-opening-fa.mp3` is a 24.1-second Persian narrator recording generated for this opening. It is bundled with the static website; there is no runtime TTS request or API key.
- Entering the East Wing starts the animated opening shot and attempts to play this file. The cutscene includes Persian captions with English caption localization, a mute button and skip controls. If autoplay is blocked, the screen offers a play button; if the file cannot load, the subtitle sequence remains available.
- The cutscene subtitle cues use `SUBTITLE_STARTS` in `client/src/ui/OpeningCinematic.tsx`. If the narration is replaced, update those cue times against the new recording.

This is a real audio file, not browser speech synthesis. It is a **static opening voice-over asset**, not the secure, backend-connected dynamic dubbing pipeline from the full design. The clue text and endings are currently text-only. No background music, spatial ambience, footsteps, thunder or sound-effects mix is included yet.

## Future production pipeline

For match-specific narration, add a server-only TTS provider adapter, timeouts and rate limits, validate generated text against the story schema, store/cache approved audio in object storage, and send the client an authorized audio URL plus timed caption cues. Keep the provider key on the server. Retain this bundled opening as a clearly identified fallback. Do not send player or private match information to a voice provider unless the service and privacy policy are approved.
