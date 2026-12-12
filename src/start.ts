import './start.css';

function needsWarning() {
  const canvas = document.createElement('canvas');
  try {
    const options: WebGLContextAttributes = { failIfMajorPerformanceCaveat: true };
    const gl = canvas.getContext('webgl2', options) ?? canvas.getContext('webgl', options);
    if (!gl) return true;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    const software = /swiftshader|llvmpipe|softpipe|software|basic render driver|lavapipe/i.test(renderer);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return software;
  } catch {
    return true;
  }
}

const dialog = document.querySelector<HTMLDialogElement>('#graphics')!;
function start() {
  dialog.remove();
  void import('./main');
}

if (needsWarning()) {
  const french = navigator.language.startsWith('fr');
  dialog.lang = french ? 'fr' : 'en';
  dialog.querySelector('h1')!.textContent = french
    ? 'Les animations risquent de saccader'
    : 'Animations may stutter';
  dialog.querySelector('p')!.textContent = french
    ? 'L’accélération matérielle semble indisponible. Pour une navigation plus fluide, active-la dans les paramètres de ton navigateur, puis relance-le.'
    : 'Hardware acceleration appears unavailable. For smoother performance, enable it in your browser settings and restart the browser.';
  const button = dialog.querySelector('button')!;
  button.textContent = french ? 'Continuer quand même' : 'Continue anyway';
  button.addEventListener('click', start, { once: true });
  dialog.addEventListener('cancel', event => event.preventDefault());
  dialog.addEventListener('close', () => { if (dialog.isConnected) dialog.showModal(); });
  dialog.showModal();
} else {
  start();
}
