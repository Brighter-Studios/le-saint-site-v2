import { StarMark } from '../scene/StarMark';

export function Footer() {
  return (
    <footer className="footer">
      <p className="footer__soon">
        <StarMark size={18} glow={false} />
        Le reste de Brighter Builds arrive bientôt : Studios, Build et Indépendant.
      </p>
      <p className="footer__copy">© 2026 Brighter Builds</p>
    </footer>
  );
}
