import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import AdventPage from './advent2d/AdventPage';
import ComingSoon from './ComingSoon';

const CartePage = lazy(() => import('./advent2d/carte/CartePage'));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ComingSoon />} />
        <Route
          path="/advent/carte"
          element={
            <Suspense fallback={null}>
              <CartePage />
            </Suspense>
          }
        />
        <Route path="/advent/*" element={<AdventPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
