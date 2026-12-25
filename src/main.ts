import '@fontsource/bangers/latin-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/grenze-gotisch/latin-800.css';
import './ui/style.css';
import { App } from './app';
import { h } from './ui/dom';

const root = document.getElementById('app')!;
try {
  const app = new App(root);
  app.title();
  // Handle for automated browser tests.
  (window as unknown as { siegeball: App }).siegeball = app;
} catch (err) {
  console.error(err);
  root.replaceChildren(h('section', { class: 'screen loading', role: 'alert' }, h('h1', null, 'No 3D, no siege.'),
    h('p', null, 'Siegeball needs WebGL 2, and this browser or device did not provide it. Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration switched on.')));
}
