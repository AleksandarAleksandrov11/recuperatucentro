/** Preguntas frecuentes. El texto de cada respuesta admite párrafos separados en el array. */
import { SITE } from '../config/site';

export type FaqItem = { q: string; a: string[] };

export const FAQ: FaqItem[] = [
  {
    q: '¿Qué es un patrón familiar?',
    a: [
      'Una forma de sentir, de reaccionar o de elegir que se repite en tu familia de generación en generación. Muchas veces se sostiene por lealtad: repites lo que vivieron tu madre o tu abuela sin darte cuenta.',
    ],
  },
  {
    q: '¿Y si no conozco bien la historia de mi familia?',
    a: [
      'No necesitas un árbol genealógico perfecto. Partimos de lo que vives hoy, de los patrones que reconoces y de la información que sí tienes.',
    ],
  },
  {
    q: 'Ya he hecho terapia. ¿Esto es diferente?',
    a: [
      'No nos quedamos en entender de dónde viene. Vamos al origen familiar del patrón y lo trabajamos hasta que deja de repetirse en tu día a día.',
    ],
  },
  {
    q: '¿Cuánto cuesta?',
    a: [
      'Depende de lo que necesites. Lo vemos en la conversación por WhatsApp, sin compromiso, cuando sepa un poco más de tu situación.',
    ],
  },
  {
    q: '¿Tengo que creer en la astrología?',
    a: ['No. La carta natal es una herramienta más, y solo la usamos si te ayuda.'],
  },
  {
    q: '¿Esto es terapia psicológica?',
    a: [
      'No. Es un acompañamiento personal que no sustituye la atención médica ni psicológica. Si estás en tratamiento, no lo dejes.',
    ],
  },
  {
    q: '¿Qué pasa cuando envío el formulario?',
    a: [
      `Se abre WhatsApp con tu mensaje ya escrito. Me lo envías, te mando el taller de ${SITE.taller.duracion} y te respondo yo personalmente, ${SITE.plazoRespuesta}.`,
    ],
  },
];
