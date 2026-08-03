import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { treatments } from "./catalog";

/**
 * Versioned questionnaire templates, one per treatment type.
 * A treatment (e.g. "Hair Loss") can have multiple template versions;
 * only the latest active version is presented to new patients.
 */
export const questionnaireTemplates = pgTable(
  "questionnaire_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    treatmentId: uuid("treatment_id")
      .notNull()
      .references(() => treatments.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    version: integer("version").default(1).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    treatmentIdx: index("idx_qt_treatment_id").on(table.treatmentId),
    activeIdx: index("idx_qt_active").on(table.isActive),
  }),
);

/**
 * Individual questions within a template. Supports multiple question types
 * and optional auto-flag rules for safety screening.
 *
 * Types: single_choice | multiple_choice | text | boolean | number_range
 * flag_rules: JSONB array of auto-reject/refer rules — e.g.
 *   [{ "operator": "equals", "value": "pregnant", "action": "refer" }]
 */
export const questionnaireQuestions = pgTable(
  "questionnaire_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => questionnaireTemplates.id, { onDelete: "cascade" }),
    questionText: text("question_text").notNull(),
    type: varchar("type", { length: 50 }).default("single_choice").notNull(),
    options: jsonb("options"),        // JSON array of { label, value } for choice types
    isRequired: boolean("is_required").default(true).notNull(),
    orderIndex: integer("order_index").default(0).notNull(),
    flagRules: jsonb("flag_rules"),   // auto-reject/refer logic — see doc above
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    templateIdx: index("idx_qq_template_id").on(table.templateId),
    orderIdx: index("idx_qq_order").on(table.orderIndex),
  }),
);

/**
 * Patient answers linked to a specific consultation.
 * One row per question per consultation.
 * is_flagged is set server-side by the blocking/flag-rules evaluator.
 */
export const questionnaireResponses = pgTable(
  "questionnaire_responses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    consultationId: uuid("consultation_id").notNull(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questionnaireQuestions.id, { onDelete: "cascade" }),
    answerValue: jsonb("answer_value").notNull(),   // string, number, boolean, or array
    isFlagged: boolean("is_flagged").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    consultationIdx: index("idx_qr_consultation_id").on(table.consultationId),
    questionIdx: index("idx_qr_question_id").on(table.questionId),
  }),
);

/**
 * Append-only audit trail for questionnaire answers.
 * Records every answer change: initial submit, revision during draft,
 * and revision after doctor rejection. NEVER updated or deleted.
 *
 * action_type values:
 *   INITIAL_SUBMIT | REVISION_DURING_DRAFT | REVISION_AFTER_REJECTION
 */
export const questionnaireAnswerAudit = pgTable(
  "questionnaire_answer_audit",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    responseId: uuid("response_id")
      .notNull()
      .references(() => questionnaireResponses.id, { onDelete: "cascade" }),
    oldValue: jsonb("old_value"),
    newValue: jsonb("new_value").notNull(),
    changedBy: uuid("changed_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    actionType: varchar("action_type", { length: 50 }).notNull().default("INITIAL_SUBMIT"),
    changedAt: timestamp("changed_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    responseIdx: index("idx_qa_response_id").on(table.responseId),
    changedByIdx: index("idx_qa_changed_by").on(table.changedBy),
  }),
);
