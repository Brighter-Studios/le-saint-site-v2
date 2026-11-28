import { BrowserRouter } from 'react-router';
import { Chalet } from './advent/Chalet';
import { Footer } from './layout/Footer';
import { Nav } from './layout/Nav';

export default function App() {
  return (
    <BrowserRouter>
      <a className="skip" href="#contenu">
        Aller aux cadeaux
      </a>
      <Nav />
      {/* One persistent room: the day panel is driven by /jour/:n inside it. */}
      <Chalet />
      <Footer />
    </BrowserRouter>
  );
}
