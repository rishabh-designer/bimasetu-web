export interface MoodBotProps {
  /** NetraBot face while nothing is hovered (a saved expression name) */
  restFace?: string;
  /** NetraBot face while `cheerKey` is set */
  cheerFace?: string;
  /** what the pointer is on, e.g. a row id; null when it's on nothing */
  cheerKey?: string | number | null;
  /** NetraBot animation played once whenever `cheerKey` changes to a new value */
  cheerMove?: string;
  /** the square's side, px; the bot inside is 7/8 of it */
  size?: number;
  /** spacing around the square */
  className?: string;
  /** accessible name; omit when the text beside the bot already says what's happening */
  label?: string;
}
