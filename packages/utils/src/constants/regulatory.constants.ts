import { companyData, externalLinks } from "./company.constants";

export interface FooterLine {
  text: string;
  bold?: boolean;
  linkHref?: string;
  linkText?: string;
}

export const footerColumns: { heading: string; lines: FooterLine[] }[] = [
  {
    heading: "The registered pharmacy",
    lines: [
      { text: companyData.tradingName, bold: true },
      { text: companyData.address },
      { text: `Telephone: ${companyData.phone}` },
      { text: `Email: ${companyData.email}` },
      { text: `Telephone answered ${companyData.hours.toLowerCase()}` },
    ],
  },
  {
    heading: "Registration and accountability",
    lines: [
      { text: "Registered pharmacy premises number: 9013248", bold: true },
      {
        text: "Excel Rx is registered with the General Pharmaceutical Council, the regulator for pharmacies and pharmacy professionals in Great Britain. You can check our registration on the register of pharmacies at ",
        linkHref: externalLinks.gphcHome,
        linkText: "pharmacyregulation.org",
      },
      {
        text: "Superintendent Pharmacist: Majd Aljeroudi, MRPharmS PgCert IP. GPhC registration number 2231157.",
      },
      {
        text: "Owner: Excel Medicine Ltd, registered in Wales, company number 16920757. Registered office: Suite G05 (Ground Floor), C/O Agnitio, Regus, Malthouse Avenue, Cardiff Gate Business Park, Cardiff, CF23 8RU.",
      },
    ],
  },
  {
    heading: "Prescribing service and data",
    lines: [
      {
        text: "Prescribing is provided by Excel Medicine Ltd from Oak Tree Court, Mulberry Drive, Cardiff Gate Business Park, Pontprennau, Cardiff, CF23 8RS, registered with Healthcare Inspectorate Wales under reference HIW/01433RM.",
      },
      {
        text: "Our prescriber is Dr Zubair Gani Wani, a doctor registered with the General Medical Council, registration number 7042110. You can check this on the GMC register at ",
        linkHref: externalLinks.gmcHome,
        linkText: "gmc-uk.org",
      },
      {
        text: "We work to the General Pharmaceutical Council's Standards for Registered Pharmacies, available at ",
        linkHref: externalLinks.gphcHome,
        linkText: "pharmacyregulation.org",
      },
      {
        text: "Excel Medicine Ltd is registered with the Information Commissioner's Office, reference C1933472.",
      },
    ],
  },
];

export const footerNav: ({ label: string; to: string } | { label: string; href: string })[] = [
  { label: "Regulatory information", to: "/regulatory-information" },
  { label: "About us", to: "/about" },
  { label: "Contact us", to: "/contact" },
  { label: "Blog", to: "/blog" },
  { label: "Check our registration", href: externalLinks.gphcRegister },
  { label: "Complaints and concerns", to: "/complaints" },
  { label: "Give feedback", to: "/contact" },
  { label: "Privacy notice", to: "/privacy-policy" },
  { label: "Cookie policy", to: "/cookie-policy" },
  { label: "Cookie preferences", to: "/cookie-policy" },
  { label: "Terms and conditions", to: "/terms" },
  { label: "Delivery information", to: "/delivery" },
  { label: "Returns and refunds", to: "/terms" },
  { label: "Patient safety and reporting side effects", to: "/safety" },
  { label: "Accessibility statement", to: "/accessibility" },
];

export const trustItems = [
  "GPhC registered pharmacy 9013248",
  "Every consultation reviewed by a GMC registered doctor",
  "Discreet plain packaging",
  "UK pharmacy team you can call",
];
