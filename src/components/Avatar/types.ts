/** sm: 16px, inside a chip. md: 24px, the sidebar's user row. lg: 38px, beside Home's greeting. */
export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  /** the person's name; the avatar shows the initials of its first two words */
  name: string;
  /** defaults to md */
  size?: AvatarSize;
  className?: string;
}
