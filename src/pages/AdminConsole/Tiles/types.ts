import type { RadarIcon } from '@animateicons/react/lucide';

export interface TileItem {
  label: string;
  desc: string;
  path: string;
  disabled?: boolean;
  /** shown at the tile's right on hover or focus; the text keeps clear of it */
  icon?: typeof RadarIcon;
}

export interface TilesProps {
  /** section heading over the grid */
  title: string;
  items: TileItem[];
  /** called with the tile's path when it's opened */
  onOpen: (path: string) => void;
  /** the grid's column classes, e.g. "grid-cols-2 lg:grid-cols-5" */
  grid: string;
}
