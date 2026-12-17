import Link from "next/link";
import { getRegions } from "@/lib/sanity/queries";
import { toLegacyRegion } from "@/lib/sanity/adapters";
import Photo from "../ui/Photo";
import Section from "../ui/Section";
import SectionHeader, { SectionBody } from "../ui/SectionHeader";
import LeadModalButton from "../LeadModalButton";
import { firstParagraph } from "@/lib/text";

export default async function StrategicRegionsES() {
  const regions = (await getRegions()).map(toLegacyRegion);

  return (
    <Section bg="paper">
      <SectionHeader
        eyebrow="Cobertura"
        title="Regiones Estratégicas"
        intro="Oportunidades en los corredores de mayor crecimiento del país."
        action={<LeadModalButton variant="outline">Solicitar portafolio</LeadModalButton>}
      />

      <SectionBody className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {regions.map((region) => (
          <Link
            key={region.slug}
            href={`/es/regiones/${region.slug}`}
            className="group relative flex aspect-[4/5] flex-col justify-end rounded-xl bg-charcoal"
          >
            {/* The photo layer clips itself; the text sits in normal flow so a
                longer description grows the card instead of being cut off
                (aspect-ratio acts as a minimum height here). */}
            <div className="media-zoom absolute inset-0 overflow-hidden rounded-xl">
              <Photo
                src={region.heroImage}
                alt={region.name_es}
                fallback="dark"
                className="absolute inset-0"
                sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
              />
            </div>
            <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-t from-charcoal/90 via-charcoal/30 to-transparent" />
            <div className="relative p-7">
              <span className="block h-px w-8 bg-gold transition-all duration-700 ease-out-expo group-hover:w-14" aria-hidden="true" />
              <h3 className="mt-4 font-display text-3xl font-medium leading-[1.1] tracking-[-0.01em] text-white">
                {region.name_es}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                {firstParagraph(region.description_es)}
              </p>
            </div>
          </Link>
        ))}
      </SectionBody>
    </Section>
  );
}
