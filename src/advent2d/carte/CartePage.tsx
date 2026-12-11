/*
 * The map's own page, /advent/carte. Its code lives in assets/carte/, which nginx keeps closed until day 4
 * (deploy/carte-gate.conf). From then on, a visitor reads it once they typed day 4's code in the terminal:
 * remembered in the browser and under their collection name.
 */
import { lazy, Suspense, Component, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { checkUnlock, isUnlockedHere, rememberEvent } from '../../advent/collection';

const TerritoryMap = lazy(() => import('./CarteMap').then((m) => ({ default: m.TerritoryMap })));

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const shell: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  display: 'grid',
  placeItems: 'center',
  background: '#15120f',
  color: '#f1e9d6',
  font: '500 15px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace',
  textAlign: 'center',
  padding: 24,
};

function Locked({ onBack, needsCode }: { onBack: () => void; needsCode?: boolean }) {
  return (
    <main style={shell}>
      <div>
        <p style={{ margin: 0, color: '#a3241c' }}>Charleville mézière.map: verrouillé</p>
        <p style={{ margin: '6px 0 20px', opacity: 0.7 }}>
          {needsCode ? "tape le code d'accès dans le terminal pour la déverrouiller." : 'la carte sera débloquée un autre jour.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          style={{ font: 'inherit', color: 'inherit', background: 'none', border: '1px solid currentColor', padding: '6px 14px', cursor: 'pointer' }}
        >
          ← retour au calendrier
        </button>
      </div>
    </main>
  );
}

class Gate extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function CartePage() {
  const navigate = useNavigate();
  const back = () => navigate('/advent');
  const [unlocked, setUnlocked] = useState<boolean | null>(() => (isUnlockedHere('carte') ? true : null));
  useEffect(() => {
    if (unlocked === null) void checkUnlock('carte').then(setUnlocked);
  }, [unlocked]);
  if (unlocked === null) return <main style={shell} aria-busy="true" />;
  if (!unlocked) return <Locked onBack={back} needsCode />;
  // The Charleville map is the unlock condition for collection item 5 (Happy pill).
  rememberEvent('map');
  return (
    <Gate fallback={<Locked onBack={back} />}>
      <Suspense fallback={<main style={shell} aria-busy="true" />}>
        <TerritoryMap onClose={back} still={still} />
      </Suspense>
    </Gate>
  );
}
