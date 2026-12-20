import { AlertTriangle, ArrowLeft, BadgeCheck, BookOpenCheck, Check, LockKeyhole, Search, ShieldAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { FIRST_CASE_TRACES, REQUIRED_TRACES_TO_ACCUSATION } from '../../../shared/src/firstCase';
import { ORGANIZATIONS } from '../../../shared/src/organizations';
import { useGameStore } from '../game/state/gameStore';
import { getCopy } from './copy';

function PanelFrame({ eyebrow, title, onClose, children, wide = false, closeLabel }: {
  eyebrow: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  closeLabel: string;
}) {
  return (
    <div className="case-panel-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`case-panel-window ${wide ? 'case-panel-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="case-panel-header">
          <span className="eyebrow">{eyebrow}</span>
          <button className="case-panel-close" onClick={onClose} aria-label={closeLabel}><X size={17} /></button>
        </header>
        <h2>{title}</h2>
        {children}
      </section>
    </div>
  );
}

export function EvidenceDetailPanel() {
  const locale = useGameStore((state) => state.locale);
  const activeEvidenceId = useGameStore((state) => state.activeEvidenceId);
  const setBoardOpen = useGameStore((state) => state.setEvidenceBoardOpen);
  if (!activeEvidenceId) return null;
  const trace = FIRST_CASE_TRACES.find((entry) => entry.id === activeEvidenceId);
  if (!trace) return null;
  const t = getCopy(locale);
  return (
    <PanelFrame eyebrow={t.evidenceReliability} title={trace.title[locale]} onClose={() => setBoardOpen(false)} closeLabel={t.close}>
      <div className="trace-detail-meta">
        <span className={`reliability-pill reliability-${trace.reliability}`}><i />{t.reliability[trace.reliability]}</span>
        <span><Search size={13} />{trace.location[locale]}</span>
      </div>
      <p className="trace-quote">“{trace.summary[locale]}”</p>
      <div className="trace-analysis">
        <span className="eyebrow"><BookOpenCheck size={13} />{t.evidenceAnalyze}</span>
        <p>{trace.analysis[locale]}</p>
      </div>
      <div className="case-panel-actions">
        <button className="secondary-action" onClick={() => setBoardOpen(true)}><ArrowLeft size={14} />{t.evidenceBoard}</button>
        <button className="primary-small-action" onClick={() => setBoardOpen(false)}>{t.close}<Check size={14} /></button>
      </div>
    </PanelFrame>
  );
}

export function EvidenceBoardPanel() {
  const locale = useGameStore((state) => state.locale);
  const foundIds = useGameStore((state) => state.foundEvidenceIds);
  const errors = useGameStore((state) => state.caseErrors);
  const accused = useGameStore((state) => state.accusedOrganizations);
  const feedback = useGameStore((state) => state.accusationFeedback);
  const outcome = useGameStore((state) => state.caseOutcome);
  const inspectEvidence = useGameStore((state) => state.inspectEvidence);
  const setBoardOpen = useGameStore((state) => state.setEvidenceBoardOpen);
  const accuse = useGameStore((state) => state.accuseOrganization);
  const clearFeedback = useGameStore((state) => state.clearAccusationFeedback);
  const t = getCopy(locale);
  const count = foundIds.length;
  const locked = count < REQUIRED_TRACES_TO_ACCUSATION;
  const close = () => setBoardOpen(false);

  return (
    <PanelFrame eyebrow={t.caseNumber} title={t.evidenceBoardTitle} onClose={close} closeLabel={t.close} wide>
      <p className="board-intro">{t.evidenceBoardIntro}</p>
      <div className="board-progress-line">
        <div className="board-progress-track"><span style={{ width: `${(count / FIRST_CASE_TRACES.length) * 100}%` }} /></div>
        <strong>{t.evidenceCount.replace('{count}', String(count))}</strong>
      </div>
      <div className="evidence-board-layout">
        <section className="trace-list" aria-label={t.evidenceBoardTitle}>
          {FIRST_CASE_TRACES.map((trace, index) => {
            const discovered = foundIds.includes(trace.id);
            return (
              <button
                key={trace.id}
                className={`trace-row ${discovered ? 'trace-row-found' : 'trace-row-unknown'}`}
                disabled={!discovered}
                onClick={() => inspectEvidence(trace.id)}
              >
                <span className="trace-row-index">0{index + 1}</span>
                <span className="trace-row-copy">
                  <strong>{discovered ? trace.title[locale] : '— — —'}</strong>
                  <small>{discovered ? trace.location[locale] : t.evidenceMissing}</small>
                </span>
                {discovered ? <BadgeCheck size={17} /> : <LockKeyhole size={15} />}
              </button>
            );
          })}
        </section>
        <aside className="accusation-rail">
          <div className="accusation-head"><span className="eyebrow">{t.accuseTitle}</span><span className="credibility-badge"><i /><i className={errors >= 1 ? 'spent' : ''} /></span></div>
          <p>{t.accuseBody}</p>
          <div className="organization-accusations">
            {ORGANIZATIONS.map((organization) => {
              const wasAccused = accused.includes(organization.id);
              return (
                <button
                  key={organization.id}
                  className={`accusation-option accusation-${organization.id}`}
                  disabled={locked || wasAccused || outcome !== 'investigating'}
                  onClick={() => { clearFeedback(); accuse(organization.id); }}
                >
                  <span className="accusation-mark" />
                  <strong>{organization.name}</strong>
                  <span>{wasAccused ? t.accusationDuplicate : t.accuseButton}</span>
                </button>
              );
            })}
          </div>
          {locked && <div className="accusation-message locked-message"><LockKeyhole size={14} /><span>{t.evidenceCountNeeded.replace('{count}', String(REQUIRED_TRACES_TO_ACCUSATION - count))}</span></div>}
          {feedback === 'locked' && <div className="accusation-message locked-message"><LockKeyhole size={14} /><span>{t.accusationLocked}</span></div>}
          {feedback === 'incorrect' && <div className="accusation-message error-message"><AlertTriangle size={14} /><span>{t.accusationWrong}</span></div>}
          {feedback === 'already-accused' && <div className="accusation-message error-message"><ShieldAlert size={14} /><span>{t.accusationDuplicate}</span></div>}
          {!locked && !feedback && outcome === 'investigating' && <div className="accusation-message ready-message"><Check size={14} /><span>{t.evidenceCountReady}</span></div>}
        </aside>
      </div>
      <footer className="board-footer"><span>{count} / 5 · BLACKTHORN HOUSE</span><button className="secondary-action" onClick={close}>{t.close}<X size={13} /></button></footer>
    </PanelFrame>
  );
}

export function CaseEndingPanel() {
  const locale = useGameStore((state) => state.locale);
  const outcome = useGameStore((state) => state.caseOutcome);
  const setScreen = useGameStore((state) => state.setScreen);
  const startCinematic = useGameStore((state) => state.startCinematic);
  const resetSession = useGameStore((state) => state.resetSession);
  const t = getCopy(locale);
  if (outcome === 'investigating') return null;
  const solved = outcome === 'solved';
  const restart = () => {
    resetSession();
    startCinematic();
  };
  return (
    <PanelFrame eyebrow={solved ? 'CASE 001  /  CONCLUDED' : 'CASE 001  /  COMPROMISED'} title={solved ? t.endingSolved : t.endingFailed} onClose={() => setScreen('menu')} closeLabel={t.close}>
      <div className={`ending-seal ${solved ? 'ending-seal-solved' : 'ending-seal-failed'}`}>{solved ? <Check size={26} /> : <AlertTriangle size={24} />}</div>
      <p className="ending-copy">{solved ? t.endingSolvedBody : t.endingFailedBody}</p>
      <div className="case-panel-actions ending-actions">
        <button className="secondary-action" onClick={() => setScreen('menu')}><ArrowLeft size={14} />{t.returnMenu}</button>
        <button className="primary-small-action" onClick={restart}>{t.caseRestart}<Check size={14} /></button>
      </div>
    </PanelFrame>
  );
}
