import { eq } from "drizzle-orm";
import { db } from "./client";
import { questionnaireTemplates, questionnaireQuestions, treatments } from "./schema";

async function seedQuestionnaires() {
  console.info("→ Seeding Questionnaires...");

  // We find the 'finasteride' treatment to attach this to, as an example.
  // In a real scenario, an assessment might be linked to multiple treatments or a category.
  const [finasteride] = await db
    .select()
    .from(treatments)
    .where(eq(treatments.slug, "finasteride"))
    .limit(1);

  if (!finasteride) {
    console.warn("Finasteride treatment not found. Please run seed-catalog first.");
    return;
  }

  // 1. Upsert Template
  let [template] = await db
    .select()
    .from(questionnaireTemplates)
    .where(eq(questionnaireTemplates.title, "Hair Loss Assessment"))
    .limit(1);

  if (!template) {
    [template] = await db
      .insert(questionnaireTemplates)
      .values({
        treatmentId: finasteride.id,
        title: "Hair Loss Assessment",
        version: 1,
        isActive: true,
      })
      .returning();
    console.info("  Created new Hair Loss Assessment template");
  } else {
    console.info("  Found existing Hair Loss Assessment template");
  }

  if (!template) throw new Error("Failed to create template");

  // 2. Clear existing questions for this template to ensure idempotency
  // This prevents duplication on repeated seed runs.
  await db
    .delete(questionnaireQuestions)
    .where(eq(questionnaireQuestions.templateId, template.id));

  console.info("  Cleared old questions to prevent duplicates");

  // 3. Insert fresh questions
  const questionsToInsert = [
    {
      templateId: template.id,
      questionText: "Are you currently pregnant or breastfeeding?",
      type: "boolean",
      options: null,
      isRequired: true,
      orderIndex: 0,
      flagRules: [
        {
          operator: "equals",
          value: true,
          action: "reject",
          message: "This treatment is not suitable during pregnancy",
        },
      ],
    },
    {
      templateId: template.id,
      questionText: "How long have you been experiencing hair loss?",
      type: "single_choice",
      options: [
        { label: "Less than 6 months", value: "lt6" },
        { label: "6-12 months", value: "6to12" },
        { label: "1-2 years", value: "1to2" },
        { label: "More than 2 years", value: "gt2" },
      ],
      isRequired: true,
      orderIndex: 1,
      flagRules: null,
    },
    {
      templateId: template.id,
      questionText: "Have you been diagnosed with any scalp conditions?",
      type: "single_choice",
      options: [
        { label: "No", value: "no" },
        { label: "Psoriasis", value: "psoriasis" },
        { label: "Seborrheic Dermatitis", value: "dermatitis" },
        { label: "Other", value: "other" },
      ],
      isRequired: true,
      orderIndex: 2,
      flagRules: [
        {
          operator: "in",
          value: ["psoriasis", "dermatitis"],
          action: "refer",
          message: "Scalp condition detected - needs doctor review",
        },
      ],
    },
    {
      templateId: template.id,
      questionText: "List any medications you are currently taking",
      type: "text",
      options: null,
      isRequired: false,
      orderIndex: 3,
      flagRules: null,
    },
  ];

  await db.insert(questionnaireQuestions).values(questionsToInsert);
  
  console.info(`  Inserted ${questionsToInsert.length} questions`);
  console.info("✓ Questionnaire seed complete");
}

async function main() {
  console.info("=== ExcelRx Questionnaire Seed ===");
  try {
    await seedQuestionnaires();
    console.info("✅ Seed complete");
    process.exit(0);
  } catch (err) {
    console.error("❌ Seed failed:", err);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("❌ Unhandled seed error:", err);
  process.exit(1);
});
