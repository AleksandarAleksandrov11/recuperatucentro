/**
 * srcset AVIF y WebP generados en build por astro:assets, para los <picture> con dirección de
 * arte (el hero: una foto en móvil y otra en escritorio). Nunca por encima del tamaño natural.
 */
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

export const QUALITY = { avif: 55, webp: 74 } as const;

export type ResponsiveSource = {
  avif: string;
  webp: string;
  /** JPG de tamaño medio: el src del <img> para navegadores sin AVIF ni WebP. */
  fallback: string;
  width: number;
  height: number;
};

export async function responsive(
  src: ImageMetadata,
  widths: readonly number[],
  quality: { avif: number; webp: number } = QUALITY,
): Promise<ResponsiveSource> {
  const usable = widths.filter((w) => w <= src.width);
  const list = usable.length ? usable : [src.width];
  const [avif, webp] = await Promise.all([
    getImage({ src, widths: list, format: 'avif', quality: quality.avif }),
    getImage({ src, widths: list, format: 'webp', quality: quality.webp }),
  ]);
  const fallbackWidth = list.find((w) => w >= 960) ?? list[list.length - 1] ?? src.width;
  const fallback = await getImage({ src, width: fallbackWidth, format: 'jpg', quality: 72 });
  return {
    avif: avif.srcSet.attribute,
    webp: webp.srcSet.attribute,
    fallback: fallback.src,
    width: src.width,
    height: src.height,
  };
}
