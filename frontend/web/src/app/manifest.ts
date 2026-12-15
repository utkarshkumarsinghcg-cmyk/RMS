import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mise · Restaurant, Café & Hotel OS',
    short_name: 'Mise RMS',
    description: 'Calm operating system for floor tables, kitchen display, billing, and hotel operations.',
    start_url: '/login',
    display: 'standalone',
    background_color: '#FBF9F5',
    theme_color: '#13251F',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
