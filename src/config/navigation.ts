export interface NavRouteItem {
  label: string;
  to: string;
  description: string;
}

export interface NavGroup {
  id: string;
  label: string;
  to?: string;
  items?: NavRouteItem[];
}

export const PRIMARY_NAV_GROUPS: NavGroup[] = [
  {
    id: 'club',
    label: 'Club',
    items: [
      {
        label: 'About WEMA FC',
        to: '/about',
        description: 'Club identity, vision, mission, and Benane Town roots.',
      },
      {
        label: 'Club History',
        to: '/history',
        description: 'Chronological club journey and milestones since 2010.',
      },
      {
        label: 'Club Management',
        to: '/management',
        description: 'Verified officials, leadership roles, and governance.',
      },
      {
        label: 'Community & Supporters',
        to: '/community',
        description: 'Supporter stories, community events, and local initiatives.',
      },
      {
        label: 'Sponsors & Partners',
        to: '/sponsors',
        description: 'Confirmed organizations supporting WEMA FC.',
      },
    ],
  },
  {
    id: 'teams',
    label: 'Teams',
    to: '/teams',
  },
  {
    id: 'matches',
    label: 'Matches',
    items: [
      {
        label: 'Fixtures & Results',
        to: '/fixtures',
        description: 'Upcoming fixtures, verified match results, and reports.',
      },
      {
        label: 'Official Club Calendar',
        to: '/calendar',
        description: 'Matches, training, anniversaries, and club dates in EAT.',
      },
      {
        label: 'Seasons Archive',
        to: '/seasons',
        description: 'Historical season records, rosters, and statistics.',
      },
    ],
  },
  {
    id: 'media-news',
    label: 'News & Media',
    items: [
      {
        label: 'Newsroom',
        to: '/news',
        description: 'Official announcements, match reports, and club updates.',
      },
      {
        label: 'Media Centre',
        to: '/media',
        description: 'Club photographs, matchday galleries, and training moments.',
      },
    ],
  },
  {
    id: 'honours',
    label: 'Honours',
    items: [
      {
        label: 'Trophy Cabinet',
        to: '/trophies',
        description: 'Club silverware archive including 2026 honours.',
      },
      {
        label: 'Hall of Fame',
        to: '/hall-of-fame',
        description: 'Honouring verified contributors to WEMA FC heritage.',
      },
    ],
  },
];

export const ALL_PUBLIC_PAGES: NavRouteItem[] = [
  { label: 'Home', to: '/', description: 'Official digital home of WEMA FC.' },
  { label: 'About WEMA FC', to: '/about', description: 'Club identity, vision, mission, and objectives.' },
  { label: 'Club History', to: '/history', description: 'Chronological timeline since 2010.' },
  { label: 'Trophy Cabinet', to: '/trophies', description: 'Verified trophies and 2026 honours.' },
  { label: 'Teams & Players', to: '/teams', description: 'Squad directory and player profiles.' },
  { label: 'Fixtures & Results', to: '/fixtures', description: 'Schedules, results, and match reports.' },
  { label: 'Official Club Calendar', to: '/calendar', description: 'Official schedule in Africa/Nairobi (EAT).' },
  { label: 'Seasons Archive', to: '/seasons', description: 'Historical season records and rosters.' },
  { label: 'Media Centre', to: '/media', description: 'Categorized club photography and video gallery.' },
  { label: 'Newsroom', to: '/news', description: 'Announcements, match reports, and club news.' },
  { label: 'Hall of Fame', to: '/hall-of-fame', description: 'Verified club legends and contributors.' },
  { label: 'Community & Supporters', to: '/community', description: 'Supporters and community initiatives.' },
  { label: 'Club Management', to: '/management', description: 'Verified club officials and roles.' },
  { label: 'Sponsors & Partners', to: '/sponsors', description: 'Confirmed club partners and sponsors.' },
  { label: 'Contact', to: '/contact', description: 'Official enquiries and club contact form.' },
];
