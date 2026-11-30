/**
 * Testimonios. Los casos de Amaia, Yolanda, Gloria y Laura salen del webinar de Lorena: la línea
 * de contexto es suya (no son citas de ellas). Cuando estén las capturas reales de WhatsApp del
 * webinar, se añaden en `captura` (ver PENDIENTES.md).
 *
 * Las capturas de MENSAJES son mensajes reales de WhatsApp que Lorena ya publicaba en su web
 * anterior, sin nombre. Hay que confirmar los permisos de todas antes de lanzar anuncios.
 */
import whatsapp1 from '../assets/testimonios/testimonio-whatsapp-1.jpg';
import whatsapp2 from '../assets/testimonios/testimonio-whatsapp-2.jpg';
import whatsapp3 from '../assets/testimonios/testimonio-whatsapp-3.jpg';
import type { ImageMetadata } from 'astro';

export type Caso = { nombre: string; contexto: string };

export const CASOS: Caso[] = [
  {
    nombre: 'Amaia',
    contexto:
      'En cuatro semanas dejó de reaccionar en automático con sus hijos y pudo poner límites sin culpa.',
  },
  {
    nombre: 'Yolanda',
    contexto:
      'Llevaba años haciendo terapias sin integrar nada. En tres meses cerró un proceso que tenía abierto desde hacía una década.',
  },
  {
    nombre: 'Gloria',
    contexto:
      'Descubrió una lealtad invisible con su abuela que le impedía ser feliz. Al soltarla, su relación de pareja cambió por completo.',
  },
  {
    nombre: 'Laura',
    contexto:
      'Pasó de terapia en terapia sin resultados a cerrar un proceso de una década y sentir una paz que no tenía desde hacía años.',
  },
];

export type Mensaje = { src: ImageMetadata; alt: string; texto: string };

/** Capturas reales. `texto` es la transcripción exacta (para lectores de pantalla y el zoom). */
export const MENSAJES: Mensaje[] = [
  {
    src: whatsapp3,
    alt: 'Mensaje de WhatsApp de una clienta sobre su sesión de constelaciones familiares.',
    texto:
      'La sesión de constelaciones familiares con Lorena fue una pasada! Es súper detallista. En todo momento me sentí muy cómoda con ella explicando mis sentimientos. Te hace ver tantas cosas..Me liberé de uno de los temas que me preocupaban. Por supuesto, el otro, a trabajarlo. TOTALMENTE RECOMENDABLE!',
  },
  {
    src: whatsapp2,
    alt: 'Mensaje de WhatsApp de una clienta sobre su sesión de bioneuroemoción.',
    texto:
      'La sesión que realicé con Lorena, de bioneuroemoción, se sirvió para darme cuenta que no me puedo responsabilizar de todos los problemas de las personas que me rodean, y que es mejor ayudarles, y acompañarle en el proceso, pero no intentar resolverlos yo misma. Además me ayudó a conectarme un poco conmigo misma y a darme cuenta por qué actuaba yo de esa manera y de cómo pequeños hechos de infancia pueden influir en nuestro presente. Gracias Lorena',
  },
  {
    src: whatsapp1,
    alt: 'Mensaje de WhatsApp de una clienta tras una constelación familiar.',
    texto:
      'Gracias Lorena, por conectarme conmigo y presentarme mi presente, tras la constelación familiar, me enseñaste a identificar... Y mejorar mi entorno mejorándome a mi.',
  },
];
