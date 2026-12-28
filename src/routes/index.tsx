import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { DisplayTitle, SectionTitle } from "@/components/display-title";
import { PageWrap, SiteShell } from "@/components/site-shell";
import { tx, useLocale } from "@/lib/i18n/locale";
import { pageHead } from "@/lib/seo";
import { SOCIALS } from "@/lib/socials";

const HOME_DESCRIPTION =
  "Damian Vink, Project Engineer werktuigbouwkunde. Engineering toolkit, projectwerkplek en marathon-trainingslogboek.";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: "Project Engineer werktuigbouwkunde & machinebouw — Damian Vink",
      description: HOME_DESCRIPTION,
      path: "/",
    }),
  component: Home,
});

function Home() {
  const { locale } = useLocale();
  return (
    <SiteShell>
      <PageWrap wide>
        <section className="reveal pb-16 pt-6 sm:pb-24 sm:pt-10">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            {tx(
              locale,
              "Project Engineer · Werktuigbouwkunde",
              "Project Engineer · Mechanical engineering",
            )}
          </p>
          <DisplayTitle text="Damian Vink." accent="Vink." className="mt-4" />
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            {tx(
              locale,
              "Ontwerp en projecten in machinebouw.",
              "Design and projects in machine building.",
            )}
          </p>
        </section>

        <section className="reveal reveal-delay-1 border-t border-line py-14 sm:py-16">
          <div className="grid gap-3">
            <Door
              num="AI"
              title="Interactive Lab"
              body={tx(
                locale,
                "Ontdek een 3D-exploded view en een interactieve wereldbol. Jij bestuurt de beweging.",
                "Explore a 3D exploded view and an interactive globe. You control the motion.",
              )}
              href="/ai-lab"
              link="Interactive Lab"
              meta={tx(locale, "Interactieve demo", "Interactive demo")}
            />
            <Door
              num="01"
              title="Engineering toolkit"
              body={tx(
                locale,
                "Eenheden, passingen, spiebanen, lagerpassingen, seegerringgroef, bevestigingsmateriaal en CAD-bronnen.",
                "Units, fits, keyways, bearing fits, circlip grooves, fasteners and CAD libraries.",
              )}
              href="https://www.mechify.nl/toolkit"
              link="Toolkit"
              meta={tx(
                locale,
                "Werktuigbouwkunde · Machinebouw",
                "Mechanical engineering · Machine building",
              )}
            />
            <Door
              num="02"
              title={tx(locale, "Projectwerkplek", "Project workspace")}
              body={tx(
                locale,
                "Fasen, stakeholders, risico’s, issues en het beslispunt.",
                "Phases, stakeholders, risks, issues and the decision gate.",
              )}
              href="/project"
              link="Project"
              meta={tx(locale, "Projectmanagement", "Project management")}
            />
            <Door
              num="03"
              title="Marathon"
              body={tx(
                locale,
                "Trainingslogboek EDP Porto Marathon, 8 november 2026.",
                "Training log, EDP Porto Marathon, 8 November 2026.",
              )}
              href="/marathon"
              link="Marathon"
              meta={tx(locale, "Logboek", "Log")}
            />
            <Door
              num="04"
              title={tx(locale, "Stamboom", "Family tree")}
              body={tx(locale, "Ontdek onze familiegeschiedenis in het privé-familiearchief. Toegang na goedkeuring.", "Explore our family history in the private family archive. Access by approval.")}
              href="/stamboom"
              link={tx(locale, "Inloggen", "Sign in")}
              meta={tx(locale, "Privé familiearchief", "Private family archive")}
            />
          </div>
        </section>

        <section className="border-t border-line py-14 sm:py-16">
          <SectionTitle text="Contact." accent="tact." />
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">
            {tx(
              locale,
              "Vragen over engineering of samenwerking? Neem contact op via onderstaande kanalen.",
              "Questions about engineering or working together? Reach out via the channels below.",
            )}
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {SOCIALS.map((item) => (
              <ContactCard key={item.href} href={item.href} label={item.label} value={item.value} />
            ))}
          </div>
        </section>
      </PageWrap>
    </SiteShell>
  );
}

function Door({
  num,
  title,
  body,
  href,
  link,
  meta,
}: {
  num: string;
  title: string;
  body: string;
  href: string;
  link: string;
  meta: string;
}) {
  const external = href.startsWith("http") || href === "/stamboom"; // Full-page navigation to the standalone secure portal.
  const linkClassName = "mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 text-sm";
  const linkContent = (
    <>
      <span>
        <strong className="font-medium text-ink">{link}</strong>
        <span className="ml-2 text-muted">{meta}</span>
      </span>
      <span aria-hidden="true" className="text-accent">
        →
      </span>
    </>
  );
  return (
    <article className="rounded-lg border border-line bg-elevated p-5">
      <div className="flex gap-4">
        <span className="font-mono text-sm text-accent">{num}</span>
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
        </div>
      </div>
      {external ? (
        <a href={href} className={linkClassName}>
          {linkContent}
        </a>
      ) : (
        <Link to={href} className={linkClassName}>
          {linkContent}
        </Link>
      )}
    </article>
  );
}

function ContactCard({ href, label, value }: { href: string; label: string; value: string }) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="flex min-h-16 items-center justify-between gap-3 rounded-lg border border-line bg-elevated px-4 py-3 transition-colors duration-150 hover:border-line-strong"
    >
      <span>
        <strong className="block text-sm font-medium text-ink">{label}</strong>
        <small className="text-sm text-muted">{value}</small>
      </span>
      <ArrowUpRight className="size-4 text-subtle" />
    </a>
  );
}
