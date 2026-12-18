import PageHeader from '../../components/PageHeader';
import {
  FitSection,
  IntentsSection,
  MappingSection,
} from './IntentAndMappingSections';
import { SizesSection, StatesSection } from './SizeAndStateSections';

/** Dev-only (/dev/buttons): every Peetal button style, size, colour and state on one page, the reference
    for the shared Button (components/Button), which draws every button in the app with it. */
export default function ButtonGalleryPage() {
  return (
    <>
      <PageHeader
        title="Button Gallery"
        subtitle="Peetal DSL - Action Buttons (Figma 3737:13064). Local dev only."
      />
      <div className="flex flex-col gap-6 pb-10">
        <StatesSection />
        <SizesSection />
        <IntentsSection />
        <FitSection />
        <MappingSection />
      </div>
    </>
  );
}
