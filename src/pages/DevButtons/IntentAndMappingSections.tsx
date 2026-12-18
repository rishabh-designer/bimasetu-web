import { ArrowRight } from 'lucide-react';
import ActionButton from '../../components/ActionButton';
import Button from '../../components/Button';
import { GalleryCell, GalleryRow, GallerySection } from './GalleryParts';
import { INTENT_ROWS, MAPPING_ROWS, VARIANT_ROWS } from './galleryData';

export function IntentsSection() {
  return (
    <GallerySection
      title="Colours"
      note="Medium. Figma gives hover, focus and pressed colours for primary only; the others are derived the same way (marked *)."
    >
      {INTENT_ROWS.map(({ intent, name, derived }) => (
        <GalleryRow key={intent} label={derived ? `${name} *` : name}>
          {VARIANT_ROWS.map(({ variant, name: style }) => (
            <GalleryCell key={variant} caption={style}>
              <ActionButton variant={variant} intent={intent}>
                Button
              </ActionButton>
            </GalleryCell>
          ))}
        </GalleryRow>
      ))}
      <div className="flex flex-wrap items-end gap-6 rounded-lg bg-side-ink p-5">
        <span className="w-[136px] text-sm font-semibold text-neutral-0">
          White, on dark *
        </span>
        {VARIANT_ROWS.map(({ variant, name: style }) => (
          <figure key={variant} className="m-0 flex flex-col items-start gap-2">
            <ActionButton variant={variant} intent="white">
              Button
            </ActionButton>
            <figcaption className="text-xs text-side-faint">{style}</figcaption>
          </figure>
        ))}
      </div>
    </GallerySection>
  );
}

export function FitSection() {
  return (
    <GallerySection title="Padding type" note="Large, in a 240px column.">
      <GalleryRow label="Hug" hint="As wide as its content">
        <div className="w-[240px]">
          <ActionButton size="lg" trailingIcon={ArrowRight}>
            Continue
          </ActionButton>
        </div>
      </GalleryRow>
      <GalleryRow
        label="Gap"
        hint="Fills the column; icon and label at opposite ends"
      >
        <div className="w-[240px]">
          <ActionButton size="lg" fit="gap" trailingIcon={ArrowRight}>
            Continue
          </ActionButton>
        </div>
      </GalleryRow>
    </GallerySection>
  );
}

export function MappingSection() {
  return (
    <GallerySection
      title="Older names, still accepted"
      note="Screens written before Peetal keep their variant names; the shared Button draws each as the Peetal style shown. Small."
    >
      {MAPPING_ROWS.map(({ old, uses, next }) => (
        <GalleryRow key={old} label={old} hint={`${uses} uses`}>
          <GalleryCell caption={`draws as ${next}`}>
            <Button variant={old} size="sm">
              Save changes
            </Button>
          </GalleryCell>
        </GalleryRow>
      ))}
    </GallerySection>
  );
}
