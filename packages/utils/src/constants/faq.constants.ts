export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqSection {
  section: string;
  items: FaqItem[];
}

export const faqData: FaqSection[] = [
  {
    section: "About Excel Rx",
    items: [
      {
        question: "Is Excel Rx a real registered pharmacy?",
        answer:
          "Yes. We are registered with the General Pharmaceutical Council under number 9013248. You can check this yourself on the register of pharmacies at pharmacyregulation.org. Our registered premises are in Cardiff and our Superintendent Pharmacist is Majd Aljeroudi.",
      },
      {
        question: "What is a Superintendent Pharmacist?",
        answer:
          "When a company owns a pharmacy, the law requires a named pharmacist to be professionally accountable for how it operates. That is the Superintendent Pharmacist. Ours is Majd Aljeroudi, GPhC number 2231157.",
      },
      {
        question: "Are you part of the NHS?",
        answer:
          "No. Excel Rx is a private pharmacy. You pay for our consultations and treatments. If you would prefer NHS care, contact your GP practice or visit nhs.uk.",
      },
      {
        question: "Who owns Excel Rx?",
        answer:
          "Excel Rx is a trading name of Excel Medicine Ltd, a company registered in Wales with company number 16920757.",
      },
    ],
  },
  {
    section: "The consultation",
    items: [
      {
        question: "Who decides whether I get a medicine?",
        answer:
          "A doctor. Dr Zubair Gani Wani, registered with the General Medical Council under number 7042110, reads every consultation and decides. The questionnaire gathers information, it never makes the decision.",
      },
      {
        question: "Can I speak to the doctor?",
        answer:
          "Yes. You can message the clinical team through your account before, during and after your consultation, and we reply within 48 hours. You can also call us on 029 2264 5305 between 9am and 6pm.",
      },
      {
        question: "What if you decide not to treat me?",
        answer:
          "Sometimes the safest answer is no. We will tell you why in plain language and point you to the care that is right for you. You will not be charged for a medicine we have not supplied.",
      },
      {
        question: "Why do you need my GP's details?",
        answer:
          "Your GP holds your full medical history and can see things we cannot. With your permission we write to them to say what we have supplied. You can say no, and we will record that, but our doctor will take it into account when deciding whether it is safe to treat you.",
      },
      {
        question: "Why do you need to check my identity?",
        answer:
          "So that medicines reach the right person and are not obtained by someone else in your name. We check identity before we supply anything, and it usually takes under two minutes.",
      },
      {
        question: "How long does a consultation take?",
        answer:
          "Most take five to ten minutes to complete. Our doctor reviews consultations during clinic hours and aims to respond within the same working day.",
      },
      {
        question: "Can I do a consultation for someone else?",
        answer:
          "No. You can only complete a consultation for yourself. Our doctor needs to assess the person who will be taking the medicine.",
      },
    ],
  },
  {
    section: "Prescriptions and dispensing",
    items: [
      {
        question: "Do I have to use Excel Rx to dispense my prescription?",
        answer:
          "No. If our doctor issues a prescription, you can choose to have it dispensed by another pharmacy. Please let us know before your order is processed.",
      },
      {
        question: "Where do your medicines come from?",
        answer:
          "All our medicines are sourced from licensed UK pharmaceutical wholesalers. We do not import medicines from outside the UK.",
      },
      {
        question: "What if I get side effects?",
        answer:
          "Contact us straight away through your account or call 029 2264 5305. If you feel very unwell, call 999 or go to your nearest A&E. You can also report side effects through the Yellow Card scheme at yellowcard.mhra.gov.uk.",
      },
    ],
  },
  {
    section: "Delivery and packaging",
    items: [
      {
        question: "What does the packaging look like?",
        answer:
          "All orders are sent in plain, unbranded packaging. There is no mention of Excel Rx, a pharmacy, or the contents on the outside.",
      },
      {
        question: "How is it delivered?",
        answer:
          "We use Royal Mail and DPD tracked services. You will receive tracking information once your order is dispatched.",
      },
      {
        question: "How quickly will it arrive?",
        answer:
          "Standard delivery takes 1 to 2 working days from dispatch. Orders approved before 2pm on a working day are usually dispatched the same day.",
      },
    ],
  },
  {
    section: "Pricing and payment",
    items: [
      {
        question: "How much does it cost?",
        answer:
          "Prices are clearly shown for each condition and medicine before you start. The price includes the consultation, the prescription (if approved), and the medicine.",
      },
      {
        question: "What payment methods do you accept?",
        answer:
          "We accept all major credit and debit cards through our secure payment provider, Stripe.",
      },
      {
        question: "Can I get a refund?",
        answer:
          "By law, we cannot accept returns of medicines once they have been dispensed. If your consultation is not approved, you will not be charged for the medicine. See our Terms and Conditions for full details.",
      },
    ],
  },
];
