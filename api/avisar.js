import { handleCallback } from '@vercel/queue';
import { deliver } from './_avisos.js';

// Sólo la llama la cola de Vercel, a la hora de cada aviso (ver «functions» en vercel.json). No tiene dirección pública.
export const POST = handleCallback(async msg => { console.log('aviso:', await deliver(msg)); }, {
  retry: (e, m) => { console.error('aviso', e.message); return m.deliveryCount >= 5 ? { acknowledge: true } : { afterSeconds: 15 * m.deliveryCount }; },
});
