import Link from "next/link";
import Image from "next/image";
import { HeroEditorial } from "@/components/hero-editorial";
import { optimizeImageUrl } from "@/lib/image";
import {
  TrustStrip,
  SafetyStrip,
  Band,
  SectionHeading,
} from "@excelrx/ui";
import { companyData } from "@excelrx/utils/client";
import { conditionsData } from "@excelrx/utils/client";

const blogPosts = [
  {
    id: "understanding-hair-loss",
    title: "Understanding Hair Loss: Causes, Myths, and Evidence-Based Treatments",
    slug: "understanding-hair-loss",
    excerpt: "Hair loss affects millions of men and women. We explain the science behind male pattern baldness and what clinical treatments actually work.",
    readingTime: 5,
    category: "Men's Health",
    author: "Dr Zubair Gani Wani",
  },
  {
    id: "how-online-consultations-work",
    title: "How Online Consultations Work: Safe, Doctor-Led Healthcare",
    slug: "how-online-consultations-work",
    excerpt: "Learn how registered online pharmacies ensure patient safety with GMC-registered prescriber reviews and secure dispensing.",
    readingTime: 4,
    category: "Clinical Safety",
    author: "Majd Aljeroudi MRPharmS",
  },
  {
    id: "weight-management-clinical-approaches",
    title: "Weight Management: Clinical Approaches to Sustainable Health",
    slug: "weight-management-clinical-approaches",
    excerpt: "A look at modern medically supervised weight loss programs, GLP-1 medications, and long-term metabolic health.",
    readingTime: 6,
    category: "Weight Loss",
    author: "Dr Zubair Gani Wani",
  },
];

export default function HomePage() {
  const displayConditions = conditionsData && conditionsData.length > 0 ? conditionsData : [
    {
      id: "mens-health",
      slug: "mens-health",
      title: "Men's Health",
      tagline: "Assessment and treatment for conditions affecting men, reviewed by a doctor.",
    },
    {
      id: "weight-loss",
      slug: "weight-loss",
      title: "Weight Loss",
      tagline: "Supported weight management, assessed by a doctor before any treatment is offered.",
    },
    {
      id: "hair-loss",
      slug: "hair-loss",
      title: "Hair Loss",
      tagline: "A private assessment of what may be causing your hair loss, and honest advice on treatment.",
    },
  ];

  return (
    <>
      {/* 1. Hero Section */}
      <HeroEditorial />

      {/* 2. Trust Marquee */}
      <TrustStrip />

      {/* 3. Four-Step Service Model */}
      <section className="bg-primary-dark py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="How we work"
            title="How we work"
            intro="Four steps. This is the whole service model, made transparent."
            dark
          />
          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: 1,
                title: "Tell us about your health",
                desc: "You complete an online consultation about your symptoms, your medical history and any medicines you already take.",
              },
              {
                step: 2,
                title: "A doctor reviews it",
                desc: "Your consultation is reviewed by our clinician.",
              },
              {
                step: 3,
                title: "Our pharmacy dispenses",
                desc: "Our pharmacy team checks and dispenses your prescription.",
              },
              {
                step: 4,
                title: "It arrives, and we stay available",
                desc: "Your medicine is sent in plain, sealed packaging by Royal Mail or DPD.",
              },
            ].map((step) => (
              <article
                key={step.step}
                className="rounded-3xl border border-surface-brand/10 bg-surface-brand/5 p-8 transition-all hover:border-accent-brand hover:bg-surface-brand/10"
              >
                <span className="text-sm font-bold uppercase tracking-[0.2em] text-accent-soft">
                  Step {step.step}
                </span>
                <h3 className="mt-3 text-xl font-extrabold text-surface-brand">{step.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-surface-brand/80">{step.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. The Clinical Decision Band */}
      <Band tone="cyan">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary-brand/70">
          The clinical decision
        </p>
        <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-ink-primary sm:text-5xl">
          A questionnaire never decides whether you get a medicine.
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-primary/85 sm:text-lg">
          Every consultation is read and assessed by a named doctor. We may ask you more questions
          before deciding, and we may decide that treatment is not right for you. If that happens we
          will explain why and tell you what to do next.
        </p>
      </Band>

      {/* 5. Services / What We Can Help With */}
      <section id="conditions" className="bg-surface-brand py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Services"
            title="What we can help with"
            intro="Each service begins with its own consultation. A doctor reviews every one before any treatment is offered."
          />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {displayConditions.map((condition) => (
              <Link
                key={condition.id}
                href={`/treatments/${condition.slug}`}
                className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-surface-light p-8 transition-all duration-300 hover:-translate-y-1 hover:border-accent-brand hover:shadow-xl"
              >
                <div className="h-1.5 w-12 rounded-full bg-gradient-to-r from-accent-brand to-accent-soft" />
                <h3 className="mt-6 text-2xl font-extrabold text-ink-primary">{condition.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{condition.tagline}</p>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-accent-brand transition-transform duration-300 group-hover:translate-x-1">
                  Learn more <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-12 text-center">
            <Link
              href="/treatments"
              className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-8 py-4 text-base font-bold text-surface-brand shadow-md transition-all hover:bg-accent-brand hover:text-ink-primary"
            >
              <span>See more treatments</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Who We Are */}
      <section className="bg-surface-brand py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <SectionHeading
              eyebrow="Who we are"
              title="Who we are"
              intro={
                <>
                  <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
                    Excel Rx is an online pharmacy operated by Excel Medicine Ltd from our registered
                    premises in Cardiff. Our Superintendent Pharmacist is {companyData.superintendent.name}, who is
                    professionally accountable for the pharmacy and everything it supplies.
                  </p>
                  <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
                    Prescribing is provided by {companyData.prescriber.name}, a doctor registered with the General
                    Medical Council. Our prescribing service is registered with Healthcare Inspectorate
                    Wales.
                  </p>
                </>
              }
            />
            <div className="grid gap-4">
              {[
                {
                  name: companyData.superintendent.name,
                  role: "Superintendent Pharmacist",
                  reg: `GPhC ${companyData.superintendent.registrationNumber}`,
                  image: companyData.superintendent.image,
                  fallback: companyData.superintendent.localFallbackImage,
                },
                {
                  name: companyData.prescriber.name,
                  role: "Prescriber, GMC registered doctor",
                  reg: `GMC ${companyData.prescriber.registrationNumber}`,
                  image: companyData.prescriber.image,
                  fallback: companyData.prescriber.localFallbackImage,
                },
              ].map((person) => (
                <div
                  key={person.name}
                  className="flex items-center gap-5 rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs hover:border-accent-brand/40 transition-colors"
                >
                  <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-full border-2 border-accent-brand/30 bg-surface-brand shadow-xs">
                    <Image
                      src={optimizeImageUrl(person.image) || person.fallback}
                      alt={person.name}
                      fill
                      sizes="(max-width: 768px) 64px, 80px"
                      className="object-cover object-top"
                    />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-ink-primary">{person.name}</h3>
                    <p className="text-sm text-ink-secondary">{person.role}</p>
                    <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-accent-brand">
                      {person.reg}
                    </p>
                  </div>
                </div>
              ))}
              <Link
                href="/about"
                className="rounded-full bg-primary-brand px-5 py-3 text-center text-sm font-bold text-surface-brand transition-colors hover:bg-accent-brand hover:text-ink-primary"
              >
                Meet the team
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. From The Blog */}
      <section className="bg-surface-light py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="From the blog"
            title="Health advice and updates"
            intro="Practical health information from our clinical team."
          />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {blogPosts.slice(0, 3).map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group flex flex-col rounded-3xl border border-slate-200 bg-surface-brand p-6 transition-all duration-300 hover:-translate-y-1 hover:border-accent-brand hover:shadow-lg"
              >
                <span className="text-xs font-bold uppercase tracking-widest text-accent-brand">
                  {post.category}
                </span>
                <h3 className="mt-3 text-lg font-extrabold text-ink-primary group-hover:text-accent-brand">
                  {post.title}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-secondary">
                  {post.excerpt}
                </p>
                <div className="mt-4 flex items-center justify-between text-xs text-ink-muted">
                  <span>{post.readingTime} min read</span>
                  <span className="font-bold text-accent-brand transition-transform group-hover:translate-x-1">
                    Read more →
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 rounded-full border-2 border-primary-brand/20 px-7 py-3 text-sm font-bold text-ink-primary transition-all hover:border-accent-brand hover:text-accent-brand"
            >
              View all articles
            </Link>
          </div>
        </div>
      </section>

      {/* 8. Safety Strip */}
      <SafetyStrip />
    </>
  );
}
