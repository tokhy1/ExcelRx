export const companyData = {
  name: "Excel Rx",
  tradingName: "Excel Rx Online Pharmacy",
  legalName: "Excel Medicine Ltd",
  tagline: "A registered pharmacy, online",
  description:
    "Excel Rx is a General Pharmaceutical Council registered pharmacy based in Cardiff. Complete an online consultation, have it reviewed by a GMC registered doctor, and receive your treatment discreetly at home.",
  address: "Oak Tree Court, Mulberry Drive, Cardiff Gate Business Park, Pontprennau, Cardiff, CF23 8RS",
  phone: "029 2264 5305",
  email: "support@excelrx.co.uk",
  hours: "Monday to Friday, 9am to 6pm",
  hoursShort: "9am to 6pm",
  registration: {
    gphc: "9013248",
    hiw: "HIW/01433RM",
    ico: "C1933472",
    companyNumber: "16920757",
  },
  registeredOffice:
    "Suite G05 (Ground Floor), C/O Agnitio, Regus, Malthouse Avenue, Cardiff Gate Business Park, Cardiff, CF23 8RU",
  couriers: "Royal Mail and DPD",
  responseTime: "Up to 48 hours",
  complaintAcknowledgement: "Up to 48 hours",
  complaintResolution: "Up to 28 days",
  deliveryChase: "Up to 72 hours",
  superintendent: {
    name: "Majd Aljeroudi",
    credentials: "MRPharmS PgCert IP",
    role: "Superintendent Pharmacist and Independent Prescriber",
    registrationNumber: "2231157",
    registrationBody: "General Pharmaceutical Council",
    bio: "Majd Aljeroudi is our Superintendent Pharmacist, which means he is professionally accountable for this pharmacy and for everything we supply. He is a community pharmacist with nearly a decade of experience, and an independent prescriber who treats a wide range of conditions.",
    // Primary: served from MinIO bucket (public-read). Falls back to static below.
    image: "http://localhost:9000/excelrx-media/team/majd-aljeroudi.jpg",
    // Fallback: Next.js static asset — always available even when MinIO is down.
    localFallbackImage: "/images/team/majd-aljeroudi.jpg",
  },
  prescriber: {
    name: "Dr Zubair Gani Wani",
    credentials: "Doctor and Independent Prescriber",
    role: "Prescriber",
    registrationNumber: "7042110",
    registrationBody: "General Medical Council",
    bio: "Dr Wani is a doctor registered with the General Medical Council. He works in men's health, with a particular focus on adult and medical circumcision and related conditions. At Excel Rx, Dr Wani reviews online consultations and decides whether treatment is appropriate.",
    // Primary: served from MinIO bucket (public-read). Falls back to static below.
    image: "http://localhost:9000/excelrx-media/team/dr-zubair-wani.jpg",
    // Fallback: Next.js static asset — always available even when MinIO is down.
    localFallbackImage: "/images/team/dr-zubair-wani.jpg",
  },
} as const;

export const externalLinks = {
  gphcRegister: "https://www.pharmacyregulation.org/registers/pharmacy/name/excel%20rx%20pharmacy",
  gphcHome: "https://www.pharmacyregulation.org",
  gmcRegister: "https://www.gmc-uk.org/registration-and-licensing/the-medical-register",
  gmcHome: "https://www.gmc-uk.org",
  hiw: "https://www.hiw.org.uk",
  ico: "https://ico.org.uk",
  yellowCard: "https://yellowcard.mhra.gov.uk",
  nhs: "https://www.nhs.uk",
  nhs111Wales: "https://111.wales.nhs.uk",
} as const;
