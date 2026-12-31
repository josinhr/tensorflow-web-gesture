export interface TvAppTile {
  readonly slug: string;
  readonly name: string;
  readonly category: string;
  readonly initials: string;
  readonly accentStart: string;
  readonly accentEnd: string;
}

export const TV_APPS: readonly TvAppTile[] = [
  {
    slug: 'streamix',
    name: 'Streamix',
    category: 'Live Streams',
    initials: 'SX',
    accentStart: '#6d28d9',
    accentEnd: '#4c1d95',
  },
  {
    slug: 'cinenova',
    name: 'CineNova',
    category: 'Movies & Series',
    initials: 'CN',
    accentStart: '#dc2626',
    accentEnd: '#991b1b',
  },
  {
    slug: 'pulsefm',
    name: 'PulseFM',
    category: 'Music & Radio',
    initials: 'PF',
    accentStart: '#059669',
    accentEnd: '#065f46',
  },
  {
    slug: 'sportgrid',
    name: 'SportGrid',
    category: 'Live Sports',
    initials: 'SG',
    accentStart: '#d97706',
    accentEnd: '#92400e',
  },
  {
    slug: 'docuworld',
    name: 'DocuWorld',
    category: 'Documentaries',
    initials: 'DW',
    accentStart: '#0284c7',
    accentEnd: '#075985',
  },
  {
    slug: 'livecast',
    name: 'LiveCast',
    category: 'Events & Talks',
    initials: 'LC',
    accentStart: '#db2777',
    accentEnd: '#9d174d',
  },
  {
    slug: 'soundwave',
    name: 'SoundWave',
    category: 'Podcasts',
    initials: 'SW',
    accentStart: '#0d9488',
    accentEnd: '#115e59',
  },
  {
    slug: 'retroplay',
    name: 'RetroPlay',
    category: 'Arcade Games',
    initials: 'RP',
    accentStart: '#7c3aed',
    accentEnd: '#5b21b6',
  },
  {
    slug: 'dayline',
    name: 'Dayline',
    category: 'World News',
    initials: 'DL',
    accentStart: '#2563eb',
    accentEnd: '#1e40af',
  },
  {
    slug: 'skycast',
    name: 'SkyCast',
    category: 'Weather & Travel',
    initials: 'SC',
    accentStart: '#0891b2',
    accentEnd: '#155e75',
  },
  {
    slug: 'photowall',
    name: 'PhotoWall',
    category: 'Photo Gallery',
    initials: 'PW',
    accentStart: '#ea580c',
    accentEnd: '#9a3412',
  },
  {
    slug: 'quizclub',
    name: 'QuizClub',
    category: 'Trivia Night',
    initials: 'QC',
    accentStart: '#ca8a04',
    accentEnd: '#854d0e',
  },
];
