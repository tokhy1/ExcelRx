import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData, externalLinks } from "@excelrx/utils/client";
import { ImageWithFallback } from "@/components/image-with-fallback";
import { optimizeImageUrl } from "@/lib/image";
import {
  ArrowRight,
  ShieldCheck,
  UserCheck,
  CheckCircle2,
  ExternalLink,
  Building2,
  Award,
  Stethoscope,
  Pill,
  User,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About Us — Clinical Team & Governance",
  description:
    "Learn about Excel Rx, our Superintendent Pharmacist Majd Aljeroudi, Prescriber Dr Zubair Gani Wani, and our registered Cardiff pharmacy premises.",
};

interface TeamMember {
  id: string;
  name: string;
  role: string;
  registrationBody: string;
  registrationNumber: string;
  bio?: string | null;
  specialties?: string[] | null;
  portraitImageUrl?: string | null;
  verificationStatus: string;
}

interface TeamData {
  doctors: TeamMember[];
  pharmacists: TeamMember[];
}

async function getTeamData(): Promise<TeamData | null> {
  try {
    const apiUrl =
      process.env.INTERNAL_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://localhost:8080/api/v1";
    const res = await fetch(`${apiUrl}/catalog/team`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function AboutPage() {
  const teamData = await getTeamData();

  const pharmacist = teamData?.pharmacists?.[0] || {
    id: "default-supt",
    name: companyData.superintendent.name,
    role: "Superintendent Pharmacist",
    registrationBody: companyData.superintendent.registrationBody,
    registrationNumber: companyData.superintendent.registrationNumber,
    bio: companyData.superintendent.bio,
    portraitImageUrl: companyData.superintendent.image,
    verificationStatus: "verified",
  };

  const prescriber = teamData?.doctors?.[0] || {
    id: "default-doc",
    name: companyData.prescriber.name,
    role: "Clinical Prescriber",
    registrationBody: companyData.prescriber.registrationBody,
    registrationNumber: companyData.prescriber.registrationNumber,
    bio: companyData.prescriber.bio,
    portraitImageUrl: companyData.prescriber.image,
    verificationStatus: "verified",
  };

  return (
    <>
      {/* ── Page Header ────────────────────────────────────────── */}
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="About Excel Rx"
            as="h1"
            title="A modern online pharmacy built on clinical accountability"
            intro={
              <>
                <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
                  Excel Rx is an online pharmacy registered with the General Pharmaceutical Council
                  under registration number{" "}
                  <strong className="font-mono text-ink-primary font-bold">
                    {companyData.registration.gphc}
                  </strong>
                  . We are a trading name of {companyData.legalName}, a dedicated healthcare provider
                  registered in Wales with company number {companyData.registration.companyNumber}.
                </p>
                <p className="mt-3 text-base leading-relaxed text-ink-secondary sm:text-lg">
                  We operate from our registered pharmacy dispensary at {companyData.address}. Our
                  independent prescribing service is regulated and registered with Healthcare
                  Inspectorate Wales under reference{" "}
                  <strong className="font-mono text-ink-primary font-bold">
                    {companyData.registration.hiw}
                  </strong>
                  .
                </p>
                <p className="mt-3 text-base leading-relaxed font-semibold text-ink-primary sm:text-lg">
                  We are a dedicated, clinician-led team. You will always know exactly which licensed
                  practitioner is responsible for your medical care and how to reach them directly.
                </p>
              </>
            }
          />
        </div>
      </section>

      {/* ── Clinical Leadership Team ───────────────────────────── */}
      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-12">
          
          {/* Card 1: Superintendent Pharmacist */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 md:p-10 shadow-xs hover:shadow-md transition-shadow">
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Pharmacist Portrait Photo */}
              <div className="w-full md:w-80 shrink-0">
                <div className="relative aspect-[4/5] sm:aspect-[3/4] md:h-80 w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-surface-brand shadow-xs">
                  <ImageWithFallback
                    src={optimizeImageUrl(pharmacist.portraitImageUrl || companyData.superintendent.image)}
                    alt={pharmacist.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 320px"
                    className="object-cover object-center"
                    priority
                    fallback={
                      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                        <User className="size-20 opacity-40" />
                      </div>
                    }
                  />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl bg-slate-900/80 backdrop-blur-xs px-3 py-1.5 text-xs text-white">
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                      <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                      GPhC Registered
                    </span>
                    <span className="font-mono font-bold text-slate-200">
                      #{pharmacist.registrationNumber}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bio & Details */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-brand/10 px-3.5 py-1 text-xs font-bold text-accent-brand">
                    <Pill className="size-3.5" />
                    Superintendent Pharmacist
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-ink-secondary">
                    Independent Prescriber
                  </span>
                </div>

                <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
                  {pharmacist.name}
                </h2>

                <p className="mt-1 text-sm font-bold text-ink-secondary">
                  {companyData.superintendent.credentials}
                </p>

                <p className="mt-0.5 text-xs font-semibold text-ink-muted">
                  {pharmacist.role || companyData.superintendent.role}
                </p>

                <div className="mt-4 rounded-2xl bg-surface-brand border border-slate-200/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
                    <Award className="size-4 text-accent-brand shrink-0" />
                    <span>
                      {pharmacist.registrationBody} &bull; Pin:{" "}
                      <span className="font-mono text-accent-brand font-extrabold">
                        {pharmacist.registrationNumber}
                      </span>
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    {pharmacist.bio || companyData.superintendent.bio}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <a
                    href={externalLinks.gphcRegister}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-primary-brand px-5 py-2.5 text-xs font-bold text-surface-brand shadow-xs hover:bg-accent-brand hover:text-ink-primary transition-all"
                  >
                    <span>Verify on GPhC Official Register</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                  <span className="text-xs text-ink-muted">
                    Regulated under General Pharmaceutical Council standards
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Clinical Prescriber */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 md:p-10 shadow-xs hover:shadow-md transition-shadow">
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Doctor Portrait Photo */}
              <div className="w-full md:w-80 shrink-0">
                <div className="relative aspect-[4/5] sm:aspect-[3/4] md:h-80 w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-surface-brand shadow-xs">
                  <ImageWithFallback
                    src={optimizeImageUrl(prescriber.portraitImageUrl || companyData.prescriber.image)}
                    alt={prescriber.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 320px"
                    className="object-cover object-center"
                    priority
                    fallback={
                      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                        <User className="size-20 opacity-40" />
                      </div>
                    }
                  />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl bg-slate-900/80 backdrop-blur-xs px-3 py-1.5 text-xs text-white">
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                      <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                      GMC Registered Doctor
                    </span>
                    <span className="font-mono font-bold text-slate-200">
                      #{prescriber.registrationNumber}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bio & Details */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                    <Stethoscope className="size-3.5" />
                    Clinical Prescriber
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-ink-secondary">
                    GMC Registered Doctor
                  </span>
                </div>

                <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
                  {prescriber.name}
                </h2>

                <p className="mt-1 text-sm font-bold text-ink-secondary">
                  {companyData.prescriber.credentials}
                </p>

                <p className="mt-0.5 text-xs font-semibold text-ink-muted">
                  {prescriber.role || companyData.prescriber.role}
                </p>

                <div className="mt-4 rounded-2xl bg-surface-brand border border-slate-200/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
                    <Award className="size-4 text-emerald-600 shrink-0" />
                    <span>
                      {prescriber.registrationBody} &bull; GMC Ref:{" "}
                      <span className="font-mono text-emerald-700 font-extrabold">
                        {prescriber.registrationNumber}
                      </span>
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    {prescriber.bio || companyData.prescriber.bio}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <a
                    href={externalLinks.gmcRegister}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-primary-brand px-5 py-2.5 text-xs font-bold text-surface-brand shadow-xs hover:bg-accent-brand hover:text-ink-primary transition-all"
                  >
                    <span>Verify on GMC Official Register</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                  <span className="text-xs text-ink-muted">
                    Clinical assessments conducted under GMC Good Medical Practice
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Governance & Pharmacy Premises */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-xs">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary-brand text-surface-brand">
                <Building2 className="size-5" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-ink-primary">
                  How our service is governed
                </h3>
                <p className="text-xs text-ink-muted">
                  Full regulatory compliance across Welsh & UK statutory health frameworks
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-ink-secondary">
              Our clinical operations follow strict Standard Operating Procedures (SOPs), regular
              clinical audits, and patient safety risk assessments under continuous direct oversight
              by our Superintendent Pharmacist and independent prescribers.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3.5 p-5 bg-surface-brand rounded-2xl border border-slate-200">
                <CheckCircle2 className="size-5 text-accent-brand shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-ink-primary">Independent Prescribing Decisions</h4>
                  <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                    Excel Medicine Ltd is clinically responsible for patient evaluations, questionnaire
                    verification, and medical prescription authorization.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-5 bg-surface-brand rounded-2xl border border-slate-200">
                <CheckCircle2 className="size-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-ink-primary">Registered Dispensary Operations</h4>
                  <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                    Excel Rx physical premises in Cardiff (GPhC #{companyData.registration.gphc}) dispenses,
                    performs secondary clinical checks, and securely packs all prescription orders.
                  </p>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
