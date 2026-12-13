import type { EventItem, EventSearchFilters } from '../types/api';

export interface CategoryMeta {
  id: string;
  label: string;
  tagline: string;
  gradient: string;
  glow: string;
  badge: string;
}

export const EVENT_CATEGORIES: CategoryMeta[] = [
  {
    id: 'music',
    label: 'Music',
    tagline: 'Live bands, DJ sets & arena tours',
    gradient: 'from-fuchsia-600/90 via-purple-600/85 to-indigo-700/90',
    glow: 'hover:shadow-fuchsia-500/25',
    badge: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/30',
  },
  {
    id: 'dance',
    label: 'Dance',
    tagline: 'Choreography nights & cultural galas',
    gradient: 'from-rose-600/90 via-pink-600/85 to-amber-500/85',
    glow: 'hover:shadow-rose-500/25',
    badge: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
  },
  {
    id: 'games',
    label: 'Games',
    tagline: 'Esports tournaments & LAN arenas',
    gradient: 'from-cyan-600/90 via-blue-600/85 to-indigo-700/90',
    glow: 'hover:shadow-cyan-500/25',
    badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/30',
  },
  {
    id: 'concert',
    label: 'Concert',
    tagline: 'Symphonies, festivals & headline shows',
    gradient: 'from-violet-600/90 via-indigo-600/85 to-blue-700/90',
    glow: 'hover:shadow-indigo-500/25',
    badge: 'bg-violet-500/20 text-violet-200 border-violet-400/30',
  },
  {
    id: 'sports',
    label: 'Sports',
    tagline: 'Championship matches & stadium nights',
    gradient: 'from-emerald-600/90 via-teal-600/85 to-cyan-700/90',
    glow: 'hover:shadow-emerald-500/25',
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
  },
  {
    id: 'theatre',
    label: 'Theatre',
    tagline: 'Broadway dramas, musicals & stage art',
    gradient: 'from-amber-600/90 via-orange-600/85 to-rose-600/90',
    glow: 'hover:shadow-amber-500/25',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
  },
  {
    id: 'conference',
    label: 'Conference',
    tagline: 'Creator summits, workshops & talks',
    gradient: 'from-sky-600/90 via-indigo-600/85 to-slate-800/90',
    glow: 'hover:shadow-sky-500/25',
    badge: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
  },
  {
    id: 'comedy',
    label: 'Comedy',
    tagline: 'Stand-up specials & late-night clubs',
    gradient: 'from-yellow-500/90 via-amber-500/85 to-orange-600/90',
    glow: 'hover:shadow-amber-500/25',
    badge: 'bg-yellow-500/20 text-yellow-100 border-yellow-300/30',
  },
];

function futureIsoFromNow(daysAhead: number, hour = 19): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  date.setHours(hour, 30, 0, 0);
  return date.toISOString();
}

export function getShowcaseEvents(): EventItem[] {
  return [
    {
      id: 'showcase-music-1',
      event_code: 'MUS-2027-101',
      name: 'Neon Pulse Electronic Festival',
      venue: 'Starlight Open Arena',
      category: 'music',
      description:
        'Three stages of live electronic, synth-pop, and headline DJ performances under a synchronized laser canopy.',
      event_date: futureIsoFromNow(6, 20),
      ticket_price: '65.00',
      total_seats: 300,
      available_seats: 94,
    },
    {
      id: 'showcase-dance-1',
      event_code: 'DAN-2027-204',
      name: 'Rhythm & Motion Dance Gala',
      venue: 'Royal Opera Pavilion',
      category: 'dance',
      description:
        'Contemporary, hip-hop, and classical fusion ensembles performing original choreography on a 360-degree stage.',
      event_date: futureIsoFromNow(9, 19),
      ticket_price: '45.00',
      total_seats: 180,
      available_seats: 52,
    },
    {
      id: 'showcase-games-1',
      event_code: 'GAM-2027-309',
      name: 'Valor Arena Championship Finals',
      venue: 'Metro Esports Dome',
      category: 'games',
      description:
        'Top international squads compete live on giant LED screens with fan meet-and-greets and retro arcade zones.',
      event_date: futureIsoFromNow(12, 16),
      ticket_price: '35.00',
      total_seats: 250,
      available_seats: 38,
    },
    {
      id: 'showcase-concert-1',
      event_code: 'CON-2027-412',
      name: 'Midnight Symphony Orchestra',
      venue: 'Grand Acoustic Hall',
      category: 'concert',
      description:
        'A 70-piece orchestra performing iconic cinema scores and modern symphonic arrangements.',
      event_date: futureIsoFromNow(15, 20),
      ticket_price: '80.00',
      total_seats: 220,
      available_seats: 64,
    },
    {
      id: 'showcase-sports-1',
      event_code: 'SPT-2027-518',
      name: 'Premier City Derby Night',
      venue: 'National Crest Stadium',
      category: 'sports',
      description:
        'Under-the-lights rivalry showdown featuring halftime fan zones and full stadium hospitality.',
      event_date: futureIsoFromNow(18, 19),
      ticket_price: '55.00',
      total_seats: 400,
      available_seats: 140,
    },
    {
      id: 'showcase-theatre-1',
      event_code: 'THE-2027-625',
      name: 'The Glass Lantern Musical',
      venue: 'Lyric Heritage Playhouse',
      category: 'theatre',
      description:
        'An acclaimed stage musical weaving live orchestral storytelling, rotating sets, and dramatic choreography.',
      event_date: futureIsoFromNow(22, 18),
      ticket_price: '70.00',
      total_seats: 150,
      available_seats: 27,
    },
    {
      id: 'showcase-conference-1',
      event_code: 'CNF-2027-731',
      name: 'Creative Makers & Design Summit',
      venue: 'Harbor Convention Center',
      category: 'conference',
      description:
        'Full-day keynotes, interactive stage demos, and networking lounges for builders and storytellers.',
      event_date: futureIsoFromNow(26, 10),
      ticket_price: '120.00',
      total_seats: 200,
      available_seats: 85,
    },
    {
      id: 'showcase-comedy-1',
      event_code: 'CMD-2027-840',
      name: 'Spotlight Comedy Late Show',
      venue: 'Velvet Lounge Club',
      category: 'comedy',
      description:
        'Five touring stand-up headliners delivering an unfiltered evening of laughs and improv.',
      event_date: futureIsoFromNow(11, 21),
      ticket_price: '30.00',
      total_seats: 120,
      available_seats: 19,
    },
  ];
}

export function filterEventsLocally(
  events: EventItem[],
  filters: EventSearchFilters,
): EventItem[] {
  return events.filter((item) => {
    if (
      filters.name &&
      !item.name.toLowerCase().includes(filters.name.trim().toLowerCase())
    ) {
      return false;
    }
    if (
      filters.venue &&
      !item.venue.toLowerCase().includes(filters.venue.trim().toLowerCase())
    ) {
      return false;
    }
    if (
      filters.category &&
      item.category.toLowerCase() !== filters.category.trim().toLowerCase()
    ) {
      return false;
    }
    const eventTime = new Date(item.event_date).getTime();
    if (
      filters.start_date &&
      eventTime < new Date(filters.start_date).getTime()
    ) {
      return false;
    }
    if (filters.end_date && eventTime > new Date(filters.end_date).getTime()) {
      return false;
    }
    const price = Number(item.ticket_price);
    if (filters.min_price && price < Number(filters.min_price)) {
      return false;
    }
    if (filters.max_price && price > Number(filters.max_price)) {
      return false;
    }
    return true;
  });
}

const CATEGORY_PREFIXES: Record<string, string> = {
  music: 'MUS',
  dance: 'DAN',
  games: 'GAM',
  concert: 'CON',
  sports: 'SPT',
  theatre: 'THE',
  conference: 'CNF',
  comedy: 'CMD',
};

export function generateEventCode(category: string): string {
  const prefix =
    CATEGORY_PREFIXES[category.trim().toLowerCase()] ||
    category.trim().slice(0, 3).toUpperCase() ||
    'EVT';
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${year}-${suffix}`;
}
