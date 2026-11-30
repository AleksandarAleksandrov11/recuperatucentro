/** Preguntas frecuentes. El texto de cada respuesta admite párrafos separados en el array. */
import { SITE, isPending } from '../config/site';

export type FaqItem = { q: string; a: string[] };

const modalidad = isPending(SITE.modalidad)
  ? // TODO (Aleks): confirmar si las sesiones son online, presenciales o ambas (PENDIENTES.md).
    'Lo vemos en nuestra conversación por WhatsApp: te cuento cómo podemos trabajar según dónde vivas y lo que te resulte más cómodo.'
  : SITE.modalidad;

export const FAQ: FaqItem[] = [
  {
    q: '¿Cuánto cuesta?',
    a: [
      'Depende de lo que necesites. Lo vemos en la conversación por WhatsApp, sin compromiso, cuando sepa un poco más de tu situación.',
    ],
  },
  {
    q: '¿Esto es terapia psicológica?',
    a: [
      'No. Es un acompañamiento personal que no sustituye la atención médica ni psicológica. Si estás en tratamiento, no lo dejes: esto puede ir a su lado.',
    ],
  },
  {
    q: '¿Las sesiones son online o presenciales?',
    a: [modalidad],
  },
  {
    q: '¿Cuánto dura el proceso?',
    a: ['Unos tres meses, adaptado a tu momento y a tu ritmo.'],
  },
  {
    q: 'Ya he hecho muchas terapias, ¿esto es diferente?',
    a: [
      'Sí. No uso una sola herramienta ni me quedo en entender. Integro varias según lo que necesitas y trabajamos hasta que el cambio se nota en el cuerpo y en tus relaciones, no solo en la cabeza.',
    ],
  },
  {
    q: '¿Tengo que creer en la astrología?',
    a: [
      'No. La carta natal es una herramienta más, y la uso solo si te ayuda a entenderte. Si no te encaja, trabajamos con las demás sin ningún problema.',
    ],
  },
  {
    q: '¿Qué pasa cuando envío el formulario?',
    a: [
      `Se abre WhatsApp con tu mensaje ya escrito. Me lo envías y te respondo yo personalmente, ${SITE.plazoRespuesta}.`,
    ],
  },
];
