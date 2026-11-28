import { StarMark } from '../scene/StarMark';

const WINGS = [
  { name: 'Studios', what: 'les projets business' },
  { name: 'Build', what: 'les projets fun et Minecraft' },
  { name: 'Indépendant', what: 'Monochrome, Starship et le reste' },
];

export function Nav() {
  return (
    <header className="nav">
      <a className="nav__brand" href="/" aria-label="Brighter Builds, accueil">
        <StarMark size={30} />
        <span>Brighter Builds</span>
      </a>
      <nav aria-label="Ailes de Brighter Builds">
        <ul className="nav__wings">
          {WINGS.map((w) => (
            <li key={w.name}>
              <span className="nav__wing" aria-disabled="true" title={`${w.name} : ${w.what}, bientôt`}>
                {w.name}
                <span className="nav__soon">bientôt</span>
              </span>
            </li>
          ))}
          <li className="nav__soon nav__soon--all" aria-hidden="true">
            bientôt
          </li>
        </ul>
      </nav>
    </header>
  );
}
