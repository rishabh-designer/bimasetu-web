import { ArrowLeft, ArrowRight, Download } from 'lucide-react';
import ActionButton from '../../components/ActionButton';
import { GalleryCell, GalleryRow, GallerySection } from './GalleryParts';
import { SIZE_ROWS, STATE_COLUMNS, VARIANT_ROWS } from './galleryData';

export function SizesSection() {
  return (
    <GallerySection
      title="Sizes and containers"
      note="Fill, primary. Text only · leading icon · trailing icon · icon only · loading."
    >
      {SIZE_ROWS.map(({ size, name, px }) => (
        <GalleryRow key={size} label={name} hint={`${px}px tall`}>
          <GalleryCell caption="Text">
            <ActionButton size={size}>Button</ActionButton>
          </GalleryCell>
          <GalleryCell caption="Leading icon">
            <ActionButton size={size} leadingIcon={ArrowLeft}>
              Button
            </ActionButton>
          </GalleryCell>
          <GalleryCell caption="Trailing icon">
            <ActionButton size={size} trailingIcon={ArrowRight}>
              Button
            </ActionButton>
          </GalleryCell>
          <GalleryCell caption="Icon only">
            <ActionButton size={size} icon={Download} aria-label="Download" />
          </GalleryCell>
          <GalleryCell caption="Loading">
            <ActionButton size={size} loading>
              Button
            </ActionButton>
          </GalleryCell>
        </GalleryRow>
      ))}
    </GallerySection>
  );
}

export function StatesSection() {
  return (
    <GallerySection
      title="Styles and states"
      note="Large, primary. Hover and focus are pinned here; hover or tab to the Default column to see them live."
    >
      {VARIANT_ROWS.map(({ variant, name, use }) => (
        <GalleryRow key={variant} label={name} hint={use}>
          {STATE_COLUMNS.map(({ name: state, props }) => (
            <GalleryCell key={state} caption={state}>
              <ActionButton variant={variant} size="lg" {...props}>
                Button
              </ActionButton>
            </GalleryCell>
          ))}
        </GalleryRow>
      ))}
    </GallerySection>
  );
}
