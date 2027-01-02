import type { PlaceCategory } from '@/types/features';

export type LngLat = [number, number];
/** West, south, east, north. Longitudes may run past 180 to cross the Pacific. */
export type MapView = [number, number, number, number];

export interface MapPin {
  id: string;
  name: string;
  at: LngLat;
  category: PlaceCategory;
  note: string;
  articleId?: string | null;
  span?: number;
}

export type MapShape =
  | { kind: 'line'; points: LngLat[]; tone: 'river' | 'route'; ships?: boolean }
  | { kind: 'arc'; from: LngLat; to: LngLat }
  | { kind: 'warm-pool'; fromLng: number; toLng: number }
  | { kind: 'wind'; fromLng: number; toLng: number; lat: number }
  | { kind: 'box'; view: MapView };

export interface StoryStep {
  title: string;
  text: string;
  view: MapView;
  /** Pins and shapes that arrive on this step. They stay on for the steps after it. */
  pins?: MapPin[];
  shapes?: MapShape[];
  /** Shapes shown on this step only. */
  only?: MapShape[];
}

export interface MapStory {
  id: string;
  name: string;
  steps: StoryStep[];
}

export const INDIA_VIEW: MapView = [67, 6, 98, 37];
const PACIFIC_VIEW: MapView = [100, -38, 285, 38];
const NATION_VIEW: MapView = [67, 17, 98, 34];

const MAHANADI: LngLat[] = [
  [81.92, 20.31], [81.7, 20.25], [81.52, 20.3], [81.55, 20.55], [81.66, 20.8], [82.02, 21.1], [82.18, 21.34],
  [82.35, 21.5], [82.47, 21.74], [82.53, 21.75], [82.85, 21.7], [83.12, 21.73], [83.39, 21.69], [83.47, 21.65],
  [83.55, 21.74], [83.69, 21.71], [83.83, 21.53], [83.98, 21.43], [83.9, 21.31], [83.91, 21.2], [83.83, 21.05],
  [83.83, 20.93], [84.01, 20.82], [84.21, 20.89], [84.31, 20.87], [84.36, 20.76], [84.54, 20.72], [84.71, 20.63],
  [84.78, 20.52], [84.89, 20.52], [85.14, 20.39], [85.5, 20.38], [85.64, 20.46], [85.77, 20.47], [86.01, 20.37],
  [86.06, 20.26], [86.16, 20.14], [86.7, 20.29],
];

// Evergreen explainers, always offered next to the news timeline. To add one, append an
// object here; nothing else needs to change.
export const MAP_STORIES: MapStory[] = [
  {
    id: 'mahanadi',
    name: 'The Mahanadi dispute',
    steps: [
      {
        title: 'A river, two states',
        text: 'Odisha says less water reaches Hirakud in the dry months. Follow the river to see why.',
        view: INDIA_VIEW,
        pins: [{ id: 'hirakud', name: 'Hirakud Dam', at: [83.87, 21.53], category: 'economy-infra', note: 'Near Sambalpur, Odisha.' }],
      },
      {
        title: 'It starts in Chhattisgarh',
        text: 'The Mahanadi rises near Sihawa and runs north first.',
        view: [80.6, 19.6, 84.4, 22.2],
        pins: [{ id: 'sihawa', name: 'Sihawa', at: [81.92, 20.31], category: 'other', note: 'Source of the river, in Dhamtari district.' }],
        shapes: [{ kind: 'line', tone: 'river', points: MAHANADI.slice(0, 9) }],
      },
      {
        title: 'Then swings east to Hirakud',
        text: 'Barrages on this upper stretch are what Odisha objects to.',
        view: [81.6, 20.2, 85, 22.6],
        shapes: [{ kind: 'line', tone: 'river', points: MAHANADI.slice(8, 17) }],
      },
      {
        title: 'On to the Bay of Bengal',
        text: 'Below the dam it cuts through Satkosia Gorge. A tribunal has had the case since 2018.',
        view: [81, 19, 87.6, 22.6],
        pins: [{ id: 'satkosia', name: 'Satkosia Gorge', at: [84.83, 20.58], category: 'environment-wildlife', note: 'Gharials are being reintroduced here.' }],
        shapes: [{ kind: 'line', tone: 'river', points: MAHANADI.slice(16) }],
      },
    ],
  },
  {
    id: 'great-nicobar',
    name: 'Great Nicobar',
    steps: [
      {
        title: 'Beside a busy sea lane',
        text: 'Ships between the Indian Ocean and the Pacific pass just north of Sumatra.',
        view: [75, -2, 106, 22],
        shapes: [{ kind: 'line', tone: 'route', ships: true, points: [[76, 5.6], [81, 5.5], [88, 6], [94.4, 6.25], [97.5, 5.6], [100.4, 3.3], [102.8, 1.6], [104.2, 1.25]] }],
      },
      {
        title: 'India’s southernmost island',
        text: 'Great Nicobar sits right beside it. The Six Degree Channel separates it from Sumatra.',
        view: [92.6, 5, 96, 7.9],
        pins: [
          { id: 'great-nicobar', name: 'Great Nicobar', at: [93.8, 7.1], category: 'environment-wildlife', note: 'About 13,000 hectares of forest proposed for diversion.' },
          { id: 'six-degree', name: 'Six Degree Channel', at: [94.45, 6.2], category: 'economy-infra', note: 'Between Great Nicobar and Sumatra, Indonesia.' },
        ],
      },
      {
        title: 'Port plan, turtle beach, naval base',
        text: 'Three claims on one small coast.',
        view: [93.2, 6.5, 94.5, 7.4],
        pins: [
          { id: 'galathea', name: 'Galathea Bay', at: [93.87, 6.81], category: 'environment-wildlife', note: 'Proposed port site and leatherback nesting beach.' },
          { id: 'campbell', name: 'Campbell Bay', at: [93.93, 7.01], category: 'defence', note: 'Home to the naval air station INS Baaz.' },
        ],
      },
    ],
  },
  {
    id: 'chips',
    name: 'Chip towns',
    steps: [
      {
        title: 'Made in Dholera',
        text: 'The site chosen for India’s first commercial fabrication plant, where circuits are etched on silicon.',
        view: [68, 20, 77, 25.5],
        pins: [{ id: 'dholera', name: 'Dholera', at: [72.19, 22.25], category: 'economy-infra', note: 'Special Investment Region, Gujarat.' }],
      },
      {
        title: 'Packed in Sanand and Jagiroad',
        text: 'Testing and packaging happen next door in Sanand, and across the country in Assam.',
        view: NATION_VIEW,
        pins: [
          { id: 'sanand', name: 'Sanand', at: [72.38, 22.99], category: 'economy-infra', note: 'Micron, Kaynes and CG Semi units.' },
          { id: 'jagiroad', name: 'Jagiroad', at: [92.2, 26.12], category: 'economy-infra', note: 'Tata Electronics facility, Assam.' },
        ],
        shapes: [{ kind: 'arc', from: [72.19, 22.25], to: [92.2, 26.12] }],
      },
      {
        title: 'An older base: Mohali',
        text: 'The government’s Semi-Conductor Laboratory is in Punjab.',
        view: NATION_VIEW,
        pins: [{ id: 'mohali', name: 'Mohali', at: [76.72, 30.7], category: 'economy-infra', note: 'Semi-Conductor Laboratory and CDIL.' }],
      },
    ],
  },
  {
    id: 'el-nino',
    name: 'El Niño',
    steps: [
      {
        title: 'A normal year',
        text: 'Trade winds push warm water west, towards Indonesia and Australia.',
        view: PACIFIC_VIEW,
        only: [
          { kind: 'warm-pool', fromLng: 150, toLng: 150 },
          { kind: 'wind', fromLng: 250, toLng: 184, lat: 8 },
          { kind: 'wind', fromLng: 250, toLng: 184, lat: -9 },
        ],
      },
      {
        title: 'An El Niño year',
        text: 'The winds weaken and the warm pool slides back east.',
        view: PACIFIC_VIEW,
        shapes: [{ kind: 'warm-pool', fromLng: 150, toLng: 214 }],
      },
      {
        title: 'Watch this box',
        text: 'Its sea surface temperature tells us whether El Niño is on.',
        view: [165, -24, 262, 24],
        pins: [{ id: 'nino', name: 'Niño 3.4 region', at: [215, 0], category: 'environment-wildlife', note: '5°N to 5°S, 170°W to 120°W.', span: 32 }],
        shapes: [{ kind: 'box', view: [190, -5, 240, 5] }],
      },
    ],
  },
];
