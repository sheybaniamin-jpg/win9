import {
  Archive,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Compass,
  DoorOpen,
  Eye,
  Globe2,
  KeyRound,
  Map,
  Pause,
  Play,
  Search,
  Settings,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { FIRST_CASE_TRACES, REQUIRED_TRACES_TO_ACCUSATION } from '../../shared/src/firstCase';
import { ORGANIZATIONS } from '../../shared/src/organizations';
import { GameViewport } from './game/scene/GameViewport';
import { useGameStore } from './game/state/gameStore';
import { CaseEndingPanel, EvidenceBoardPanel, EvidenceDetailPanel } from './ui/CasePanels';
import { getCopy } from './ui/copy';
import { OpeningCinematic } from './ui/OpeningCinematic';

type ModalProps = { onClose: () => void; children: ReactNode; eyebrow: string };

function Dialog({ onClose, children, eyebrow }: ModalProps) {
  const locale = useGameStore((state) => state.locale);
  const t = getCopy(locale);
  return (
    <div className="dialog-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog-card" role="dialog" aria-modal="true" aria-label={eyebrow}>
        <div className="dialog-topline">
          <span className="eyebrow">{eyebrow}</span>
          <button className="icon-button dialog-close" onClick={onClose} aria-label={t.close}><X size={17} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

function FloorPlan({ compact = false }: { compact?: boolean }) {
  const locale = useGameStore((state) => state.locale);
  const t = getCopy(locale);
  const position = useGameStore((state) => state.playerPosition);
  const mapX = Math.min(158, Math.max(2, ((position[0] + 15) / 30) * 160));
  const mapY = Math.min(130, Math.max(2, ((position[1] + 12) / 24) * 132));
  return (
    <div className={`floor-plan ${compact ? 'floor-plan-compact' : ''}`}>
      <svg viewBox="0 0 160 132" role="img" aria-label={`${t.mapTitle}: ${t.roomNames[useGameStore.getState().room as keyof typeof t.roomNames] ?? useGameStore.getState().room}`}>
        <rect className="map-room map-room-north" x="38" y="0" width="84" height="28" />
        <rect className="map-room map-room-library" x="0" y="29" width="37" height="75" />
        <rect className="map-room map-room-main" x="38" y="29" width="84" height="75" />
        <rect className="map-room map-room-east" x="123" y="29" width="37" height="75" />
        <rect className="map-room map-room-entry" x="43" y="105" width="74" height="27" />
        <path className="map-door" d="M 38 64 L 38 70 M 122 64 L 122 70 M 77 28 L 83 28 M 77 105 L 83 105" />
        <path className="map-detail" d="M 48 39 H 112 M 48 94 H 112 M 7 39 H 30 M 130 39 H 153" />
        <circle className="map-player-halo" cx={mapX} cy={mapY} r="7" />
        <circle className="map-player" cx={mapX} cy={mapY} r="3.2" />
      </svg>
      {!compact && (
        <div className="map-rooms" aria-hidden="true">
          <span className="map-label map-label-north">{t.roomNames['North Gallery']}</span>
          <span className="map-label map-label-library">{t.roomNames['The Library']}</span>
          <span className="map-label map-label-main">{t.roomNames['Grand Hall']}</span>
          <span className="map-label map-label-east">{t.roomNames['East Foyer']}</span>
          <span className="map-label map-label-entry">{t.roomNames['Entrance Vestibule']}</span>
        </div>
      )}
    </div>
  );
}

function ArchivePanel({ onClose }: { onClose: () => void }) {
  const locale = useGameStore((state) => state.locale);
  const t = getCopy(locale);
  const descriptions: Record<(typeof ORGANIZATIONS)[number]['id'], string> = {
    veil: t.organizationVeil,
    archive: t.organizationArchive,
    covenant: t.organizationCovenant,
  };
  const icons = { veil: Shield, archive: Archive, covenant: KeyRound };
  return (
    <Dialog eyebrow="THE THREE ORGANIZATIONS" onClose={onClose}>
      <h2>{t.archiveTitle}</h2>
      <p className="dialog-lede">{t.archiveIntro}</p>
      <div className="organization-list">
        {ORGANIZATIONS.map((organization, index) => {
          const Icon = icons[organization.id];
          return (
            <article className="organization-card" key={organization.id} style={{ '--faction': organization.color } as CSSProperties}>
              <div className="organization-mark"><Icon size={19} strokeWidth={1.4} /></div>
              <div className="organization-copy">
                <div className="organization-meta"><span>0{index + 1}</span><span>{organization.epithet}</span></div>
                <h3>{organization.name}</h3>
                <p>{descriptions[organization.id]}</p>
              </div>
              <span className="organization-ornament" aria-hidden="true">✳</span>
            </article>
          );
        })}
      </div>
      <p className="dialog-footnote"><Sparkles size={14} /> {t.unavailable}</p>
    </Dialog>
  );
}

function MenuDialog({ onClose }: { onClose: () => void }) {
  const panel = useGameStore((state) => state.panel);
  const locale = useGameStore((state) => state.locale);
  const t = getCopy(locale);
  const setLocale = useGameStore((state) => state.setLocale);
  const reducedMotion = useGameStore((state) => state.reducedMotion);
  const setReducedMotion = useGameStore((state) => state.setReducedMotion);

  if (!panel) return null;
  if (panel === 'archive') return <ArchivePanel onClose={onClose} />;
  if (panel === 'case') {
    return (
      <Dialog eyebrow={t.caseNumber} onClose={onClose}>
        <div className="case-dialog-header"><div className="case-symbol"><Eye size={24} strokeWidth={1.2} /></div><div><span className="eyebrow">{t.chapter}</span><h2>{t.caseTitle}</h2></div></div>
        <p className="case-summary">{t.caseSummary}</p>
        <div className="case-dialog-facts">
          <span><span className="fact-dot" /> BLACKTHORN HOUSE</span><span>31 YEARS SEALED</span><span>02:17 AM</span>
        </div>
        <p className="dialog-footnote"><Sparkles size={14} /> {t.caseNote}</p>
      </Dialog>
    );
  }
  if (panel === 'controls') {
    return (
      <Dialog eyebrow={t.controlsTitle} onClose={onClose}>
        <h2>{t.controlsIntro}</h2>
        <div className="controls-list">
          <div className="control-row"><span className="control-icon"><Compass size={17} /></span><span>{t.controlsHint}</span><div className="key-cluster"><kbd>W</kbd><div><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div></div><span className="control-alt">ARROW KEYS</span></div>
          <div className="control-row"><span className="control-icon"><ArrowUpRight size={17} /></span><span>{t.runHint}</span><div className="key-cluster"><kbd>SHIFT</kbd></div><span className="control-alt">HOLD</span></div>
          <div className="control-row"><span className="control-icon"><Search size={17} /></span><span>{t.examineHint}</span><div className="key-cluster"><kbd>E</kbd></div><span className="control-alt">NEAR A TRACE</span></div>
          <div className="control-row"><span className="control-icon"><ClipboardList size={17} /></span><span>{t.boardHint}</span><div className="key-cluster"><kbd>B</kbd></div><span className="control-alt">OPEN BOARD</span></div>
          <div className="control-row"><span className="control-icon"><Map size={17} /></span><span>{t.mapHint}</span><div className="key-cluster"><kbd>M</kbd></div><span className="control-alt">TOGGLE</span></div>
          <div className="control-row"><span className="control-icon"><Eye size={17} /></span><span>{t.zoomHint}</span><div className="key-cluster"><kbd>SCROLL</kbd></div><span className="control-alt">WHEEL</span></div>
          <div className="control-row"><span className="control-icon"><Pause size={17} /></span><span>{t.pauseHint}</span><div className="key-cluster"><kbd>ESC</kbd></div><span className="control-alt">MENU</span></div>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog eyebrow={t.settingTitle} onClose={onClose}>
      <h2>{t.settingTitle}</h2>
      <div className="setting-row">
        <div><span className="eyebrow">{t.language}</span><p>Interface language</p></div>
        <div className="segmented-control" role="group" aria-label={t.language}>
          <button className={locale === 'en' ? 'selected' : ''} onClick={() => setLocale('en')}>{t.languageEnglish}</button>
          <button className={locale === 'fa' ? 'selected' : ''} onClick={() => setLocale('fa')}>{t.languagePersian}</button>
        </div>
      </div>
      <div className="setting-row">
        <div><span className="eyebrow">{t.motion}</span><p>{t.motionDescription}</p></div>
        <button className={`switch ${reducedMotion ? 'switch-on' : ''}`} aria-pressed={reducedMotion} onClick={() => setReducedMotion(!reducedMotion)}><span />{reducedMotion ? t.motionOn : t.motionOff}</button>
      </div>
      <p className="dialog-footnote"><Settings size={14} /> {t.audioSettingsNote}</p>
    </Dialog>
  );
}

function MainMenu() {
  const locale = useGameStore((state) => state.locale);
  const t = getCopy(locale);
  const startCinematic = useGameStore((state) => state.startCinematic);
  const resetSession = useGameStore((state) => state.resetSession);
  const panel = useGameStore((state) => state.panel);
  const setPanel = useGameStore((state) => state.setPanel);
  const setLocale = useGameStore((state) => state.setLocale);
  const toggleLocale = () => setLocale(locale === 'en' ? 'fa' : 'en');
  return (
    <main className={`menu-layer ${locale === 'fa' ? 'rtl-copy' : ''}`}>
      <div className="menu-vignette" />
      <header className="menu-topbar">
        <button className="brand-lockup" onClick={() => setPanel(null)} aria-label="THE HOLLOW home">
          <span className="brand-monogram">H</span>
          <span className="brand-copy"><strong>THE HOLLOW</strong><small>{t.subtitle}</small></span>
        </button>
        <div className="topbar-case"><span className="topbar-line" /><span>{t.chapter}</span><span className="topbar-line" /></div>
        <button className="language-button" onClick={toggleLocale} aria-label={locale === 'en' ? 'Switch to Persian' : 'Switch to English'}><Globe2 size={15} /><span>{locale === 'en' ? 'EN' : 'فا'}</span></button>
      </header>

      <nav className="menu-rail" aria-label="Main menu">
        <button onClick={() => setPanel('archive')} className={panel === 'archive' ? 'rail-active' : ''}><Archive size={16} /><span>{t.archive}</span><i /></button>
        <button onClick={() => setPanel('case')} className={panel === 'case' ? 'rail-active' : ''}><BookOpen size={16} /><span>{t.caseFile}</span><i /></button>
        <button onClick={() => setPanel('controls')} className={panel === 'controls' ? 'rail-active' : ''}><CircleHelp size={16} /><span>{t.controls}</span><i /></button>
        <button onClick={() => setPanel('settings')} className={panel === 'settings' ? 'rail-active' : ''}><Settings size={16} /><span>{t.settings}</span><i /></button>
      </nav>

      <section className="menu-hero">
        <div className="hero-kicker"><span className="status-pip" />{t.incident}<span className="kicker-rule" /></div>
        <h1><span>{t.titleLineOne}</span><em>{t.titleLineTwo}</em></h1>
        <p className="hero-description">{t.introduction}</p>
        <div className="hero-actions">
          <button className="primary-action" onClick={() => { resetSession(); startCinematic(); }}>
            <span className="action-icon"><DoorOpen size={19} strokeWidth={1.6} /></span>
            <span><strong>{t.enter}</strong><small>{t.enterHint}</small></span>
            <ChevronRight className="action-chevron" size={19} />
          </button>
          <button className="text-action" onClick={() => setPanel('case')}><span>{t.caseFile}</span><ChevronRight size={15} /></button>
        </div>
      </section>

      <aside className="incident-card">
        <div className="incident-card-head"><span className="eyebrow">{t.featured}</span><span className="case-stamp">01</span></div>
        <h2>{t.featuredHeadline}</h2>
        <p>{t.featuredBody}</p>
        <div className="incident-divider" />
        <div className="incident-card-foot"><span><Eye size={13} /> {t.caseNumber}</span><button onClick={() => setPanel('case')} aria-label={t.caseFile}><ArrowUpRight size={16} /></button></div>
      </aside>

      <footer className="menu-footer">
        <div className="online-availability"><span className="availability-dash" /><span>{t.online}</span><small>{t.onlineStatus}</small></div>
        <button className="build-label" onClick={() => setPanel('controls')}><span>{t.localBuild}</span><ChevronRight size={14} /></button>
      </footer>
      {panel && <MenuDialog onClose={() => setPanel(null)} />}
    </main>
  );
}

function GameHUD() {
  const locale = useGameStore((state) => state.locale);
  const t = getCopy(locale);
  const room = useGameStore((state) => state.room);
  const setPaused = useGameStore((state) => state.setPaused);
  const setMapOpen = useGameStore((state) => state.setMapOpen);
  const setEvidenceBoardOpen = useGameStore((state) => state.setEvidenceBoardOpen);
  const discoverEvidence = useGameStore((state) => state.discoverEvidence);
  const mapOpen = useGameStore((state) => state.mapOpen);
  const evidenceBoardOpen = useGameStore((state) => state.evidenceBoardOpen);
  const activeEvidenceId = useGameStore((state) => state.activeEvidenceId);
  const nearbyEvidenceId = useGameStore((state) => state.nearbyEvidenceId);
  const foundEvidenceIds = useGameStore((state) => state.foundEvidenceIds);
  const caseOutcome = useGameStore((state) => state.caseOutcome);
  const paused = useGameStore((state) => state.paused);
  const roomLabel = t.roomNames[room as keyof typeof t.roomNames] ?? room;
  const nearbyTrace = FIRST_CASE_TRACES.find((trace) => trace.id === nearbyEvidenceId);
  const evidenceCount = foundEvidenceIds.length;
  const objectiveText = evidenceCount < REQUIRED_TRACES_TO_ACCUSATION
    ? t.collectObjective.replace('{count}', String(evidenceCount))
    : t.accuseObjective.replace('{count}', String(evidenceCount));
  return (
    <div className={`game-hud ${locale === 'fa' ? 'rtl-copy' : ''}`}>
      <header className="hud-top">
        <div className="hud-location">
          <div className="hud-brand"><span className="hud-monogram">H</span><span>THE HOLLOW</span><i /></div>
          <div className="hud-case-tag"><span className="eyebrow">{t.caseNumber}</span><strong>{roomLabel}</strong></div>
        </div>
        <div className="hud-actions">
          <button className={`evidence-board-launch ${evidenceBoardOpen ? 'evidence-board-launch-active' : ''}`} onClick={() => setEvidenceBoardOpen(!evidenceBoardOpen)}><ClipboardList size={15} /><span>{t.evidenceBoard}</span><b>{evidenceCount}/5</b></button>
          <div className="hud-session"><span className="local-led" /><div><strong>{t.localOnly}</strong><small>{t.noNetwork}</small></div><div className="session-separator" /><button className="hud-icon" onClick={() => setPaused(true)} aria-label={t.pauseHint}><Pause size={17} /></button></div>
        </div>
      </header>

      <div className="objective-card">
        <span className="objective-index">{String(Math.min(evidenceCount, 5)).padStart(2, '0')}</span>
        <div><span className="eyebrow">{t.investigation}</span><p>{objectiveText}</p><div className="objective-progress"><span style={{ width: `${(evidenceCount / 5) * 100}%` }} /></div></div>
      </div>

      {nearbyTrace && !paused && !evidenceBoardOpen && !activeEvidenceId && caseOutcome === 'investigating' && (
        <button className="interaction-prompt" onClick={() => discoverEvidence(nearbyTrace.id)} aria-label={`${t.examinePrompt}: ${nearbyTrace.title[locale]}`}>
          <kbd>E</kbd><span><small>{t.examinePrompt}</small><strong>{nearbyTrace.title[locale]}</strong></span><Search size={16} />
        </button>
      )}

      <footer className="hud-bottom">
        <div className="hud-room-indicator"><span className="room-marker" /><div><span className="eyebrow">{t.currentArea}</span><strong>{roomLabel}</strong></div></div>
        <div className="control-dock">
          <div className="dock-control"><span className="key-cluster mini"><kbd>W</kbd><div><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div></span><span>{t.controlsHint}</span></div>
          <span className="dock-divider" />
          <div className="dock-control"><kbd className="single-key">SHIFT</kbd><span>{t.runHint}</span></div>
          <span className="dock-divider" />
          <div className="dock-control"><kbd className="single-key">E</kbd><span>{t.examineHint}</span></div>
          <span className="dock-divider" />
          <button className={`dock-control map-toggle ${evidenceBoardOpen ? 'map-toggle-active' : ''}`} onClick={() => setEvidenceBoardOpen(!evidenceBoardOpen)}><kbd className="single-key">B</kbd><span>{t.evidenceBoardShort}</span></button>
          <span className="dock-divider" />
          <button className={`dock-control map-toggle ${mapOpen ? 'map-toggle-active' : ''}`} onClick={() => setMapOpen(!mapOpen)}><kbd className="single-key">M</kbd><span>{t.mapHint}</span></button>
          <span className="dock-divider" />
          <div className="dock-control"><span className="mouse-wheel-icon"><i /></span><span>{t.zoomHint}</span></div>
        </div>
        <div className="hud-build">THE EAST WING <span>·</span> LOCAL BUILD</div>
      </footer>

      <button className={`map-launch ${mapOpen ? 'map-launch-active' : ''}`} onClick={() => setMapOpen(!mapOpen)} aria-label={t.mapHint}>
        <Map size={16} /><span>{mapOpen ? t.close : t.mapHint}</span><kbd>M</kbd>
      </button>
      {mapOpen && (
        <aside className="map-panel">
          <div className="map-panel-header"><div><span className="eyebrow">BLACKTHORN HOUSE</span><strong>{t.mapTitle}</strong></div><button className="map-close" onClick={() => setMapOpen(false)} aria-label={t.close}><X size={15} /></button></div>
          <FloorPlan />
          <div className="map-panel-footer"><span><i className="map-legend-dot" />{t.mapLegend}</span><span>5 ROOMS MAPPED</span></div>
        </aside>
      )}
      {caseOutcome !== 'investigating' && <CaseEndingPanel />}
      {caseOutcome === 'investigating' && activeEvidenceId && <EvidenceDetailPanel />}
      {caseOutcome === 'investigating' && evidenceBoardOpen && <EvidenceBoardPanel />}
      {paused && <PauseDialog />}
    </div>
  );
}

function PauseDialog() {
  const locale = useGameStore((state) => state.locale);
  const t = getCopy(locale);
  const setPaused = useGameStore((state) => state.setPaused);
  const setScreen = useGameStore((state) => state.setScreen);
  return (
    <div className="pause-layer">
      <section className="pause-card">
        <span className="pause-seal"><Pause size={20} /></span>
        <span className="eyebrow">THE EAST WING  /  02:17 AM</span>
        <h2>{t.pauseTitle}</h2>
        <p>{t.pauseBody}</p>
        <button className="primary-action pause-primary" onClick={() => setPaused(false)}><span className="action-icon"><Play size={17} /></span><span><strong>{t.resume}</strong><small>ESC  /  RESUME</small></span><ChevronRight className="action-chevron" size={18} /></button>
        <button className="leave-action" onClick={() => setScreen('menu')}><ChevronLeft size={15} />{t.returnMenu}</button>
      </section>
    </div>
  );
}

export function App() {
  const screen = useGameStore((state) => state.screen);
  const locale = useGameStore((state) => state.locale);
  const reducedMotion = useGameStore((state) => state.reducedMotion);
  useEffect(() => {
    document.documentElement.lang = locale === 'fa' ? 'fa' : 'en';
    document.documentElement.dir = locale === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full';
  }, [locale, reducedMotion]);

  return (
    <div className={`app-shell ${screen === 'game' ? 'in-game' : 'at-menu'} ${locale === 'fa' ? 'locale-fa' : ''}`}>
      <GameViewport />
      {screen === 'menu' ? <MainMenu /> : screen === 'cinematic' ? <OpeningCinematic /> : <GameHUD />}
    </div>
  );
}
