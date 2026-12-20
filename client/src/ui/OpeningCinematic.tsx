import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '../game/state/gameStore';
import { getCopy } from './copy';

const SUBTITLE_STARTS = [0, 6, 11.5, 19.2];

export function OpeningCinematic() {
  const locale = useGameStore((state) => state.locale);
  const startedAt = useGameStore((state) => state.cinematicStartedAt);
  const setScreen = useGameStore((state) => state.setScreen);
  const t = getCopy(locale);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [elapsed, setElapsed] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const currentLine = useMemo(() => {
    let active = 0;
    SUBTITLE_STARTS.forEach((start, index) => { if (elapsed >= start) active = index; });
    return active;
  }, [elapsed]);

  const finish = () => {
    audioRef.current?.pause();
    setScreen('game');
  };

  useEffect(() => {
    const audio = audioRef.current;
    const started = startedAt || Date.now();
    if (audio) {
      audio.currentTime = 0;
      audio.volume = 0.88;
      audio.muted = false;
      const attempt = audio.play();
      if (attempt) attempt.catch(() => setBlocked(true));
    }
    const timer = window.setInterval(() => {
      const current = audio && !audio.paused ? audio.currentTime : (Date.now() - started) / 1000;
      setElapsed(current);
      if (current > 25 && (!audio || audio.paused)) finish();
    }, 100);
    return () => {
      window.clearInterval(timer);
      audio?.pause();
    };
    // start once for each cinematic instance; audio's playback state is read from the element.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Escape' || event.code === 'Space') {
        event.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const playNarration = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      await audio.play();
      setBlocked(false);
      setFailed(false);
    } catch {
      setBlocked(true);
    }
  };

  return (
    <main className={`cinematic-layer ${locale === 'fa' ? 'rtl-copy' : ''}`}>
      <audio
        ref={audioRef}
        src="/audio/the-hollow-opening-fa.mp3"
        preload="auto"
        onPlay={() => { setPlaying(true); setBlocked(false); }}
        onPause={() => setPlaying(false)}
        onError={() => { setFailed(true); setPlaying(false); }}
        onEnded={finish}
      />
      <div className="cinematic-vignette" />
      <div className="cinematic-topline">
        <span><i />{t.openingEyebrow}</span>
        <button className="cinematic-skip" onClick={finish}>{t.skipIntro}<kbd>ESC</kbd></button>
      </div>
      <section className="cinematic-title-block">
        <span className="eyebrow">{t.chapter}</span>
        <h1>{t.openingTitle}</h1>
        <div className="cinematic-rule"><i /></div>
        <span className="cinematic-incident">{t.caseTitle}</span>
      </section>
      <section className="subtitle-card" aria-live="polite" aria-atomic="true">
        <div className="subtitle-head">
          <span className="voice-mark"><span /><span /><span /><span /><span /></span>
          <span>{playing ? t.openingVoicePlaying : t.openingVoice}</span>
          <button className="subtitle-volume" onClick={() => {
            const audio = audioRef.current;
            if (!audio) return;
            audio.muted = !audio.muted;
            setMuted(audio.muted);
          }} aria-label={muted ? 'Unmute narration' : 'Mute narration'}>{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
        </div>
        <p key={currentLine} className="subtitle-line">{t.openingLines[currentLine]}</p>
        {(blocked || failed) && <p className="voice-status">{failed ? t.openingVoiceUnavailable : t.openingVoiceBlocked}</p>}
        {blocked && !failed && <button className="narration-play" onClick={playNarration}><Volume2 size={14} />{t.playNarration}</button>}
        <div className="subtitle-progress"><span style={{ width: `${Math.min(100, (elapsed / 24.1) * 100)}%` }} /></div>
      </section>
      <div className="cinematic-footnote"><span>01</span><i />{t.localBuild}<span className="cinematic-key-hint">SPACE  /  SKIP</span></div>
    </main>
  );
}
