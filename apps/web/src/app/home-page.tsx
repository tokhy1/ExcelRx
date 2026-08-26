import Link from "next/link";
import Image from "next/image";
import { optimizeImageUrl } from "@/lib/image";
import {
  getFeaturedProducts,
  getCatalogTreatments,
  getCatalogCategories,
} from "@/lib/api";

const trustBadges = [
  { icon: "shield", label: "GPhC Registered", sublabel: "Pharmacy #9876543" },
  { icon: "clock", label: "Next-Day Delivery", sublabel: "Free over £30" },
  { icon: "user-check", label: "UK Doctors", sublabel: "Free consultation" },
  { icon: "lock", label: "Secure & Private", sublabel: "256-bit encryption" },
];

const howItWorks = [
  {
    step: "01",
    title: "Choose Your Treatment",
    description: "Browse our range of clinically-approved treatments and find what suits you.",
  },
  {
    step: "02",
    title: "Complete a Consultation",
    description: "Answer a few health questions so our doctors can ensure it's safe for you.",
  },
  {
    step: "03",
    title: "Doctor Reviews",
    description: "A UK-registered doctor reviews your consultation — usually within hours.",
  },
  {
    step: "04",
    title: "Discreet Delivery",
    description: "Approved prescriptions are dispensed and delivered in plain packaging.",
  },
];

const faqs = [
  {
    q: "Is ExcelRx a registered pharmacy?",
    a: "Yes. ExcelRx is registered with the General Pharmaceutical Council (GPhC) and regulated by the MHRA. All prescriptions are issued by UK-registered doctors.",
  },
  {
    q: "How long does delivery take?",
    a: "Standard delivery is 2-3 working days. Next-day delivery is available for orders placed before 3pm, Monday to Friday. All packaging is plain and discreet.",
  },
  {
    q: "Do I need a prescription?",
    a: "Some of our products are available over the counter, while others require a prescription. For prescription-only medicines, our doctors will assess your consultation free of charge.",
  },
  {
    q: "Is my information kept private?",
    a: "Absolutely. We use 256-bit encryption and comply with UK GDPR. Your medical data is only accessible to the healthcare professionals involved in your care.",
  },
];

function TrustIcon({ name }: { name: string }) {
  switch (name) {
    case "shield":
      return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case "clock":
      return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case "user-check":
      return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <polyline points="17 11 19 13 23 9" />
        </svg>
      );
    case "lock":
      return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      );
    default:
      return null;
  }
}

export default async function HomePage() {
  const [featuredProducts, treatments, categories] = await Promise.all([
    getFeaturedProducts(6).catch(() => []),
    getCatalogTreatments().catch(() => []),
    getCatalogCategories().catch(() => []),
  ]);

  return (
    <div>
      {/* Hero */}
      <section className="relative bg-hero-gradient bg-mesh">
        <div className="container-page py-16 sm:py-20 lg:py-28">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/70 backdrop-blur-sm rounded-full border border-primary/10 mb-6 animate-fade-in">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              <span className="text-sm font-medium text-text-primary">
                Now accepting new patients
              </span>
            </div>
            <h1 className="font-display text-display-lg sm:text-display-xl font-bold text-text-primary mb-6 animate-fade-in-up">
              Healthcare that puts{" "}
              <span className="text-gradient">you first</span>
            </h1>
            <p className="text-body-lg text-text-secondary max-w-2xl mx-auto mb-8 animate-fade-in-up">
              Expert consultations with UK-registered doctors, clinically-approved treatments, and discreet delivery to your door. No waiting rooms, no judgement.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in-up">
              <Link href="/treatments" className="btn-primary text-base px-8 py-3.5">
                Browse Treatments
                <svg className="w-4 h-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
              <Link href="/products" className="btn-outline text-base px-8 py-3.5">
                Shop Products
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Badges */}
      <section className="border-b border-gray-100 bg-white">
        <div className="container-page py-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-8">
            {trustBadges.map((badge) => (
              <div key={badge.label} className="flex items-center gap-3 justify-center sm:justify-start">
                <div className="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary flex-shrink-0">
                  <TrustIcon name={badge.icon} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">{badge.label}</p>
                  <p className="text-xs text-text-muted">{badge.sublabel}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="section-padding bg-white">
          <div className="container-page">
            <div className="text-center mb-10">
              <h2 className="font-display text-display-md font-bold text-text-primary mb-3">
                Shop by Category
              </h2>
              <p className="text-body max-w-xl mx-auto">
                Clinically-approved treatments across a range of conditions, all dispensed by our UK pharmacy.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/products?category=${cat.slug}`}
                  className="group flex flex-col items-center p-4 sm:p-6 rounded-2xl bg-surface-warm hover:bg-primary hover:text-white transition-all duration-300 text-center"
                >
                  <div className="w-12 h-12 rounded-xl bg-white/80 group-hover:bg-white/20 flex items-center justify-center mb-3 transition-colors">
                    <svg className="w-6 h-6 text-primary group-hover:text-white transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                  </div>
                  <span className="text-sm font-medium text-text-primary group-hover:text-white transition-colors">
                    {cat.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How It Works */}
      <section className="section-padding bg-surface-warm">
        <div className="container-page">
          <div className="text-center mb-12">
            <h2 className="font-display text-display-md font-bold text-text-primary mb-3">
              How It Works
            </h2>
            <p className="text-body max-w-xl mx-auto">
              From consultation to delivery in four simple steps.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {howItWorks.map((step, i) => (
              <div key={step.step} className="relative">
                <div className="bg-white rounded-2xl p-6 shadow-card h-full">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    <span className="text-sm font-bold text-primary">{step.step}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-text-primary mb-2">
                    {step.title}
                  </h3>
                  <p className="text-sm text-text-secondary leading-relaxed">
                    {step.description}
                  </p>
                </div>
                {i < howItWorks.length - 1 && (
                  <div className="hidden lg:block absolute top-1/2 -right-4 w-8 h-0.5 bg-primary/20" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Treatments */}
      {treatments.length > 0 && (
        <section className="section-padding bg-white">
          <div className="container-page">
            <div className="flex items-end justify-between mb-10">
              <div>
                <h2 className="font-display text-display-md font-bold text-text-primary mb-3">
                  Popular Treatments
                </h2>
                <p className="text-body">
                  Clinically-approved treatments prescribed by UK doctors.
                </p>
              </div>
              <Link
                href="/treatments"
                className="hidden sm:inline-flex items-center gap-1 text-sm font-medium text-primary hover:text-primary-light transition-colors"
              >
                View all
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {treatments.slice(0, 6).map((treatment: any) => (
                <Link
                  key={treatment.id}
                  href={`/treatments/${treatment.slug}`}
                  className="card-treatment group"
                >
                  <div className="w-12 h-12 rounded-xl bg-primary/5 flex items-center justify-center mb-4 group-hover:bg-primary/10 transition-colors">
                    <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-text-primary mb-2 group-hover:text-primary transition-colors">
                    {treatment.name}
                  </h3>
                  <p className="text-sm text-text-secondary line-clamp-2 mb-4">
                    {treatment.description || "Expert consultation and treatment available."}
                  </p>
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                    Learn more
                    <svg className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </Link>
              ))}
            </div>
            <div className="mt-8 text-center sm:hidden">
              <Link href="/treatments" className="btn-outline text-sm">
                View All Treatments
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Featured Products */}
      {featuredProducts.length > 0 && (
        <section className="section-padding bg-surface-warm">
          <div className="container-page">
            <div className="flex items-end justify-between mb-10">
              <div>
                <h2 className="font-display text-display-md font-bold text-text-primary mb-3">
                  Featured Products
                </h2>
                <p className="text-body">
                  Our most popular products, dispensed by our UK pharmacy.
                </p>
              </div>
              <Link
                href="/products"
                className="hidden sm:inline-flex items-center gap-1 text-sm font-medium text-primary hover:text-primary-light transition-colors"
              >
                View all
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredProducts.map((product: any) => (
                <Link
                  key={product.id}
                  href={`/products/${product.slug}`}
                  className="card-product group"
                >
                  <div className="aspect-[4/3] bg-gradient-to-br from-primary/5 to-secondary/10 flex items-center justify-center relative overflow-hidden">
                    {product.image ? (
                      <Image
                        src={optimizeImageUrl(product.image) ?? product.image}
                        alt={product.name}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <svg className="w-16 h-16 text-primary/20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                      </svg>
                    )}
                    {product.isPrescriptionOnly && (
                      <div className="absolute top-3 right-3">
                        <span className="badge-pom">POM</span>
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-medium text-text-primary group-hover:text-primary transition-colors mb-1">
                      {product.name}
                    </h3>
                    {product.minPrice && (
                      <p className="text-lg font-bold text-primary">
                        From &pound;{(() => { const val = parseFloat(product.minPrice); return isNaN(val) ? "0.00" : val.toFixed(2); })()}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="section-padding bg-white">
        <div className="container-page max-w-3xl">
          <div className="text-center mb-10">
            <h2 className="font-display text-display-md font-bold text-text-primary mb-3">
              Frequently Asked Questions
            </h2>
            <p className="text-body">
              Everything you need to know about using ExcelRx.
            </p>
          </div>
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <details
                key={i}
                className="group bg-surface-warm rounded-2xl border border-gray-100 overflow-hidden transition-all"
              >
                <summary className="flex items-center justify-between p-5 cursor-pointer list-none">
                  <span className="font-medium text-text-primary pr-4">
                    {faq.q}
                  </span>
                  <svg
                    className="w-5 h-5 text-text-muted flex-shrink-0 transition-transform group-open:rotate-180"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </summary>
                <div className="px-5 pb-5">
                  <p className="text-sm text-text-secondary leading-relaxed">{faq.a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section-padding bg-primary">
        <div className="container-page text-center">
          <h2 className="font-display text-display-md font-bold text-white mb-4">
            Ready to get started?
          </h2>
          <p className="text-lg text-white/80 max-w-xl mx-auto mb-8">
            Browse our range of treatments and get expert care from UK-registered doctors, all from the comfort of your home.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/treatments"
              className="inline-flex items-center justify-center px-8 py-3.5 bg-white text-primary font-medium rounded-xl hover:bg-white/90 transition-all"
            >
              Browse Treatments
            </Link>
            <Link
              href="/products"
              className="inline-flex items-center justify-center px-8 py-3.5 border-2 border-white/30 text-white font-medium rounded-xl hover:bg-white/10 transition-all"
            >
              Shop Products
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
