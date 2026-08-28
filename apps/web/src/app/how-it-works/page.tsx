import type { Metadata } from "next";
import HowItWorksClient from "./how-it-works-client";

export const metadata: Metadata = {
  title: "How It Works — Transparent Online Pharmacy",
  description:
    "Learn about our 7-step clinical service model. From online health consultation and GMC doctor assessment to registered pharmacy dispensing and tracked delivery.",
};

export default function HowItWorksPage() {
  return <HowItWorksClient />;
}
