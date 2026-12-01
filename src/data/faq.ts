/** Preguntas frecuentes. El texto de cada respuesta admite párrafos separados en el array. */
import { SITE } from '../config/site';

export type FaqItem = { q: string; a: string[] };

export const FAQ: FaqItem[] = [
  {
    q: '¿Es para mí si ahora estoy soltera?',
    a: [
      'Sí. Trabajamos sobre cómo te relacionas, tengas pareja o no. Si estás soltera, para que la próxima relación no repita la misma historia.',
    ],
  },
  {
    q: '¿Cuánto cuesta?',
    a: [
      'Depende de lo que necesites. Lo vemos en la conversación por WhatsApp, sin compromiso, cuando sepa un poco más de tu situación.',
    ],
  },
  {
    q: '¿Cuánto dura el proceso?',
    a: ['Tres meses, con sesiones individuales conmigo y acompañamiento entre sesiones.'],
  },
  {
    q: '¿Y si no conozco bien la historia de mi familia?',
    a: [
      'No necesitas un árbol genealógico perfecto. Partimos de lo que vives hoy, de los patrones que reconoces y de la información que sí tienes.',
    ],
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
      `Se abre WhatsApp con tu mensaje ya escrito. Me lo envías, te mando el taller gratuito y te respondo yo personalmente, ${SITE.plazoRespuesta}.`,
    ],
  },
];
