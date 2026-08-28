export interface ConditionData {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  redFlags: string[];
  consultationQuestions: string[];
  treatments: string;
  exclusions: string[];
  relatedFaqs: string[];
}

export const conditionsData: ConditionData[] = [
  {
    id: "mens-health",
    slug: "mens-health",
    title: "Men's Health",
    tagline: "Assessment and treatment for conditions affecting men, reviewed by a doctor.",
    description:
      "Men's health covers a range of conditions that many men find difficult to raise in person. Our online service lets you describe your symptoms privately, and have them reviewed by a doctor registered with the General Medical Council.",
    redFlags: [
      "Sudden, severe or worsening symptoms",
      "Any symptom you have had for more than a few weeks without improvement",
      "Blood in urine or semen",
      "Pain that stops you from daily activities, or pain at rest",
    ],
    consultationQuestions: [
      "Your symptoms, how long you have had them and how they affect you",
      "Your medical history, including any existing conditions",
      "Any medicines you currently take",
      "Anything else you want the doctor to know",
    ],
    treatments:
      "Treatment for this condition can include topical treatments, oral tablets, or lifestyle measures. Which of these is right for you is a decision for our doctor after he has assessed your consultation.",
    exclusions: [
      "If your symptoms need to be examined in person",
      "If you are under 18",
      "If you are not living in the UK with a UK delivery address",
      "If our doctor decides that treatment is not safe for you",
    ],
    relatedFaqs: [
      "Who decides whether I get a medicine?",
      "Can I speak to the doctor?",
      "Do I have to use Excel Rx to dispense my prescription?",
      "What if you decide not to treat me?",
    ],
  },
  {
    id: "weight-loss",
    slug: "weight-loss",
    title: "Weight Loss",
    tagline: "Supported weight management, assessed by a doctor before any treatment is offered.",
    description:
      "Weight loss is about more than willpower, and no two bodies respond the same way. Our service gives you a private consultation with a doctor who will look at your history, your current health and the medicines you take before deciding what, if anything, is right for you.",
    redFlags: [
      "Sudden, unexplained weight loss",
      "Chest pain, shortness of breath or feeling faint",
      "A history of an eating disorder that is not being managed",
      "Pregnancy or planning a pregnancy",
    ],
    consultationQuestions: [
      "Your current weight, height and how your weight has changed recently",
      "Your medical history, including any heart, kidney or liver conditions",
      "Any medicines you currently take",
      "Anything else you want the doctor to know",
    ],
    treatments:
      "Treatment for this condition can include oral tablets, or lifestyle and dietary measures. Which of these is right for you is a decision for our doctor after he has assessed your consultation.",
    exclusions: [
      "If your weight loss needs to be managed in person",
      "If you are under 18",
      "If you are not living in the UK with a UK delivery address",
      "If our doctor decides that treatment is not safe for you",
    ],
    relatedFaqs: [
      "Who decides whether I get a medicine?",
      "Why do you need my GP's details?",
      "What does it cost?",
      "Why can I not see the medicines and prices before I start?",
    ],
  },
  {
    id: "hair-loss",
    slug: "hair-loss",
    title: "Hair Loss",
    tagline: "A private assessment of what may be causing your hair loss, and honest advice on treatment.",
    description:
      "Hair loss is common, and it is often treatable, but not always. The right approach depends on what is causing it, which is why our service starts with a consultation rather than a product.",
    redFlags: [
      "Sudden or patchy hair loss, or hair loss with a rash",
      "Hair loss after a recent illness, surgery or stressful event",
      "Hair loss with itching, burning or scalp pain",
      "Hair loss in a woman, or hair loss before age 25 in a man",
    ],
    consultationQuestions: [
      "How long your hair loss has been happening and how quickly it is progressing",
      "Your medical history, including any hormone related conditions",
      "Any medicines you currently take",
      "Anything else you want the doctor to know",
    ],
    treatments:
      "Treatment for this condition can include topical treatments, oral tablets, or lifestyle measures. Which of these is right for you is a decision for our doctor after he has assessed your consultation.",
    exclusions: [
      "If your hair loss needs to be examined in person",
      "If you are under 18",
      "If you are not living in the UK with a UK delivery address",
      "If our doctor decides that treatment is not safe for you",
    ],
    relatedFaqs: [
      "Who decides whether I get a medicine?",
      "What if you decide not to treat me?",
      "Do I have to use Excel Rx to dispense my prescription?",
      "What does it cost?",
    ],
  },
];
