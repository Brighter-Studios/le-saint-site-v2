import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import AdventPage from './advent2d/AdventPage';
import ComingSoon from './ComingSoon';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ComingSoon />} />
        <Route path="/advent/*" element={<AdventPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
