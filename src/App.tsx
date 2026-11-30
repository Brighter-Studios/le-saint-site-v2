import { BrowserRouter, Route, Routes } from 'react-router';
import AdventPage from './advent2d/AdventPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<AdventPage />} />
      </Routes>
    </BrowserRouter>
  );
}
