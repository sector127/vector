import { metalFinish, ralColor } from './finishes.js';

// One word on one facade in four builds. The pictures in public/assets/samples are the visualizer's own
// close-up of exactly these settings (text "კაფე", night and dusk),
// and size is what it reports for them, in metres.
// Redo both if a setting changes.
export const SIGN_SAMPLES = [
  { id: 'front', medium: 'letters', time: 'estDaysLetters', letterHeightCm: 50, size: [1.9, 0.5], look: { signType: 'letters', lighting: 'front', finish: metalFinish('brass') } },
  { id: 'halo', medium: 'letters', time: 'estDaysLetters', letterHeightCm: 50, size: [1.9, 0.5], look: { signType: 'letters', lighting: 'back', finish: metalFinish('brass') } },
  { id: 'box', medium: 'lightbox', time: 'estDaysLightbox', letterHeightCm: 36, size: [1.7, 0.7], look: { signType: 'box', lighting: 'front', finish: ralColor('9010') } },
  { id: 'plain', medium: 'letters', time: 'estDaysLetters', letterHeightCm: 50, size: [1.9, 0.5], look: { signType: 'letters', lighting: 'off', finish: metalFinish('steel') } },
];
