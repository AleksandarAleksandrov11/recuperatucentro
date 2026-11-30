/**
 * Fotos de la web. Para cambiar una foto por una de Lorena basta con sustituir el archivo de
 * src/assets/fotos con el mismo nombre (ver source/fotos/README.md) y, si hace falta, el texto
 * alternativo y el encuadre (position = object-position) de aquí.
 */
import heroMovil from '../assets/fotos/hero-movil.jpg';
import heroEscritorio from '../assets/fotos/hero-escritorio.jpg';
import teSuena from '../assets/fotos/te-suena.jpg';
import metodo from '../assets/fotos/metodo.jpg';
import quienSoy from '../assets/fotos/quien-soy.jpg';
import cierre from '../assets/fotos/cierre.jpg';
import type { ImageMetadata } from 'astro';

export type Foto = { src: ImageMetadata; alt: string; position: string };

export const FOTOS = {
  heroMovil: {
    src: heroMovil,
    alt: 'Una mujer sentada junto a una ventana, con una taza entre las manos, mirando hacia fuera en calma.',
    position: '50% 38%',
  },
  heroEscritorio: {
    src: heroEscritorio,
    alt: 'Una mujer sentada junto a una ventana, con una taza entre las manos, mirando hacia fuera en calma.',
    position: '55% 40%',
  },
  teSuena: {
    src: teSuena,
    alt: 'Unas manos sobre una libreta abierta, junto a una taza de té.',
    position: '50% 50%',
  },
  metodo: {
    src: metodo,
    alt: 'Un camino entre árboles con la luz de la mañana entrando entre las ramas.',
    position: '50% 55%',
  },
  quienSoy: {
    src: quienSoy,
    alt: 'Una butaca de lino junto a una ventana con plantas, en un espacio tranquilo de sesión.',
    position: '40% 50%',
  },
  cierre: {
    src: cierre,
    alt: 'Una mujer de espaldas caminando por un campo de trigo.',
    position: '45% 45%',
  },
} satisfies Record<string, Foto>;
