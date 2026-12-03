/**
 * Testimonios del carrusel, primero los de patrones familiares. Están reescritos a partir de
 * mensajes reales de WhatsApp y de los casos del webinar (se respeta lo que dicen; se ha limpiado la
 * redacción para que se lea bien). Los nombres son los que usa Lorena en el webinar; el resto va
 * sin nombre, con una línea de contexto.
 * Las capturas originales, ya recortadas sin datos personales, están en source/testimonios/capturas.
 * Hay que confirmar los permisos de todas antes de lanzar anuncios (PENDIENTES.md).
 */

export type Testimonio = {
  texto: string;
  /** Vacío si va sin nombre: entonces solo se ve el detalle. */
  autora: string;
  detalle: string;
  /** cita = sus palabras; caso = lo cuenta Lorena. */
  tipo: 'cita' | 'caso';
};

export const TESTIMONIOS: Testimonio[] = [
  {
    tipo: 'cita',
    texto:
      'Que no tengan miedo de conocer su historia: se puede. La liberación que sientes al soltar lo que no es tuyo es indescriptible.',
    autora: 'María Isabel',
    detalle: 'Trabajó la historia de su abuela',
  },
  {
    tipo: 'caso',
    texto:
      'Descubrió una lealtad invisible con su abuela que no la dejaba ser feliz. Al soltarla, su relación de pareja cambió por completo.',
    autora: 'Gloria',
    detalle: 'Lo cuenta Lorena',
  },
  {
    tipo: 'cita',
    texto:
      'Me hizo ver que algunos de mis comportamientos no son solo por lo que soy, sino por lo que arrastro de generaciones pasadas.',
    autora: '',
    detalle: 'Tras una sesión individual',
  },
  {
    tipo: 'caso',
    texto:
      'Llegó pensando en dejar a su pareja por miedo a repetir la historia de su madre. Hoy disfruta de su relación con mucha más tranquilidad.',
    autora: 'Manuela',
    detalle: 'Lo cuenta Lorena',
  },
  {
    tipo: 'caso',
    texto:
      'En cuatro semanas dejó de reaccionar en automático con sus hijos y pudo poner límites sin culpa.',
    autora: 'Amaia',
    detalle: 'Lo cuenta Lorena',
  },
  {
    tipo: 'cita',
    texto:
      'Sentía un desasosiego que no me dejaba entregarme en la relación. Ahora siento que he recuperado mi centro: tranquilidad, paz y mucha energía vital.',
    autora: 'Mónica',
    detalle: 'Tras dos meses de proceso',
  },
  {
    tipo: 'caso',
    texto:
      'Llevaba años haciendo terapias sin integrar nada. En tres meses cerró un proceso que tenía abierto desde hacía una década.',
    autora: 'Yolanda',
    detalle: 'Lo cuenta Lorena',
  },
  {
    tipo: 'cita',
    texto:
      'Siempre acababa con hombres que no estaban disponibles. Hoy he conocido a una persona maravillosa que me quiere, y estoy aprendiendo que la pareja es paz.',
    autora: 'Belén',
    detalle: 'Tras tres meses de proceso',
  },
  {
    tipo: 'cita',
    texto: 'Me enseñaste a identificar lo que repetía y a mejorar mi entorno mejorándome a mí.',
    autora: 'Javiera',
    detalle: 'Tras una constelación familiar',
  },
  {
    tipo: 'cita',
    texto:
      'Desde que conocí a Lorena se me han clarificado mucho las cosas. Mis pasos son pequeñitos, pero esto ha sido un antes y un después.',
    autora: '',
    detalle: 'Alumna de la comunidad Recupera tu Centro',
  },
  {
    tipo: 'cita',
    texto:
      'Su manera de guiar transmite calma y confianza. Me llevo la certeza de haber dado un paso más en mi camino.',
    autora: '',
    detalle: 'Tras una sesión de bioneuroemoción',
  },
  {
    tipo: 'cita',
    texto: 'Me liberé de uno de los temas que más me preocupaban. Totalmente recomendable.',
    autora: '',
    detalle: 'Tras una constelación familiar',
  },
];
