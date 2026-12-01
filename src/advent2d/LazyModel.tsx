import { type ComponentProps, lazy, Suspense } from 'react';

/** three.js only loads once a piece is on screen, so the calendar stays light. */
const Model = lazy(() => import('./ModelView'));

export function ModelView(props: ComponentProps<typeof Model>) {
  return (
    <Suspense fallback={<div className={`bv-model is-loading${props.className ? ` ${props.className}` : ''}`} />}>
      <Model {...props} />
    </Suspense>
  );
}
