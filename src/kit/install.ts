import * as motion from 'motion/react';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { components } from './components';

declare global {
  // eslint-disable-next-line no-var
  var __BRIGHTER_KIT__: {
    version: 1;
    React: typeof React;
    jsxRuntime: typeof jsxRuntime;
    motion: typeof motion;
    components: typeof components;
  };
}

/** Shares this page's React, Motion and kit with the day modules served by the API. */
export function installKit() {
  globalThis.__BRIGHTER_KIT__ = Object.freeze({ version: 1, React, jsxRuntime, motion, components });
}
