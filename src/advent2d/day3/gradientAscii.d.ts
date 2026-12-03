export interface GradientASCIIOptions {
  colors?: string[];
  shape?: 'horizon' | 'pinch' | 'rise' | 'eclipse';
  characters?: string;
  cellSize?: number;
  glow?: number;
  flicker?: number;
  clickEffect?: 'none' | 'wave' | 'burst';
  fontFamily?: string;
  [key: string]: unknown;
}
/** Fills `container` with the ASCII gradient and returns the function that removes it. */
export function mountGradientASCII(container: HTMLElement, options?: GradientASCIIOptions): () => void;
