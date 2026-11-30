import { useRef } from 'react';
import { Link } from 'react-router';
import ColorBends from './components/bits/ColorBends';
import VariableProximity from './components/bits/VariableProximity';
import { StarMark } from './scene/StarMark';
import './coming-soon.css';

const colors = ['#ff5c7a', '#8a5cff', '#00ffd1'];

export default function ComingSoon() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <main className="coming-soon">
      <div className="coming-soon__background" aria-hidden="true">
        <ColorBends colors={colors} rotation={90} speed={window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.2} scale={1} frequency={1} warpStrength={1} mouseInfluence={1} noise={0.15} parallax={0.5} iterations={1} intensity={1.5} bandWidth={6} transparent />
      </div>
      <header className="coming-soon__header"><span className="coming-soon__brand"><StarMark size={32} glow={false} /><span>Brighter Builds<sup>®</sup></span></span><Link to="/advent/">Advent 2026 <span aria-hidden="true">↗</span></Link></header>
      <div className="coming-soon__content">
        <p>Brighter Builds</p>
        <h1 ref={titleRef}><VariableProximity label="Coming soon." containerRef={titleRef} radius={140} fromFontVariationSettings="'wght' 400, 'opsz' 9" toFontVariationSettings="'wght' 1000, 'opsz' 40" /></h1>
        <p>Something new is on its way.</p>
      </div>
      <footer className="coming-soon__footer">Brighter Builds © 2026</footer>
    </main>
  );
}
