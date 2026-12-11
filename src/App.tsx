import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import AdventPage from './advent2d/AdventPage';
import ComingSoon from './ComingSoon';

const CartePage = lazy(() => import('./advent2d/carte/CartePage'));
/** Day 5: the Pirate Chest, loaded only when visited. */
const TokenHunt = lazy(() => import('./tokenhunt/ChestClicker'));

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
        <Route
          path="/token-hunt/*"
          element={
            <Suspense fallback={null}>
              <TokenHunt />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
