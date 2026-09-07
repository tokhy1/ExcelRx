import {
  pgTable,
  uuid,
  varchar,
  text,
  date,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { treatments, productVariants } from "./catalog";

/**
 * Doctors — registered prescribers with GMC verification.
 * One user can be a doctor (1:1 via unique user_id FK).
 */
export const doctors = pgTable(
  "doctors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    gmcNumber: varchar("gmc_number", { length: 50 }).notNull().unique(),
    specialties: jsonb("specialties"),   // ["Dermatology", "General Practice"]
    bio: text("bio"),
    portraitImageKey: varchar("portrait_image_key", { length: 255 }),
    verificationStatus: varchar("verification_status", { length: 50 }).default("pending").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index("idx_doctors_user_id").on(table.userId),
    gmcIdx: uniqueIndex("idx_doctors_gmc").on(table.gmcNumber),
  }),
);

import { uniqueIndex } from "drizzle-orm/pg-core";

/**
 * Pharmacists — GPhC registered dispensers.
 * One user can be a pharmacist (1:1 via unique user_id FK).
 */
export const pharmacists = pgTable(
  "pharmacists",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    gphcNumber: varchar("gphc_number", { length: 50 }).notNull().unique(),
    portraitImageKey: varchar("portrait_image_key", { length: 255 }),
    verificationStatus: varchar("verification_status", { length: 50 }).default("pending").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index("idx_pharmacists_user_id").on(table.userId),
    gphcIdx: uniqueIndex("idx_pharmacists_gphc").on(table.gphcNumber),
  }),
);

/**
 * Consultations — the core medical workflow record.
 * Created when a patient selects a treatment and starts a questionnaire.
 * Doctor reviews, approves, rejects, or requests more info.
 */
export const consultations = pgTable(
  "consultations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    doctorId: uuid("doctor_id").references(() => doctors.id, { onDelete: "set null" }),
    treatmentId: uuid("treatment_id")
      .notNull()
      .references(() => treatments.id, { onDelete: "cascade" }),
    // The specific product variant the patient selected before starting the
    // consultation. Persisted so payment always uses the patient's actual
    // selection (resolved authoritatively server-side) rather than a default.
    // Nullable: old consultations and non-variant flows may not set it.
    selectedVariantId: uuid("selected_variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    status: varchar("status", { length: 50 }).default("pending").notNull(),
    clinicalNotes: text("clinical_notes"),
    rejectionReason: text("rejection_reason"),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    patientIdx: index("idx_consultations_patient").on(table.patientId),
    doctorIdx: index("idx_consultations_doctor").on(table.doctorId),
    statusIdx: index("idx_consultations_status").on(table.status),
    treatmentIdx: index("idx_consultations_treatment").on(table.treatmentId),
  }),
);

/**
 * Prescriptions — issued by a doctor for an approved consultation.
 * Pharmacist marks as dispensed.
 *
 * Status: issued | dispensed | cancelled
 */
export const prescriptions = pgTable(
  "prescriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    consultationId: uuid("consultation_id")
      .notNull()
      .unique()
      .references(() => consultations.id, { onDelete: "cascade" }),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctors.id, { onDelete: "cascade" }),
    pharmacistId: uuid("pharmacist_id").references(() => pharmacists.id, { onDelete: "set null" }),
    status: varchar("status", { length: 50 }).default("issued").notNull(),
    validUntil: date("valid_until", { mode: "date" }),
    issuedAt: timestamp("issued_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    dispensedAt: timestamp("dispensed_at", { withTimezone: true, mode: "date" }),
    pdfUrl: varchar("pdf_url", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    consultationIdx: index("idx_prescriptions_consultation").on(table.consultationId),
    doctorIdx: index("idx_prescriptions_doctor").on(table.doctorId),
    statusIdx: index("idx_prescriptions_status").on(table.status),
  }),
);

/**
 * Medical history — one-to-one with a user. Stores declarative conditions,
 * allergies, and current medications. Read-only for patients once submitted.
 */
export const medicalHistory = pgTable(
  "medical_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    conditions: jsonb("conditions"),         // ["Hypertension", "Diabetes Type 2"]
    allergies: jsonb("allergies"),            // ["Penicillin", "Latex"]
    currentMedications: jsonb("current_medications"),  // ["Metformin 500mg", "Lisinopril 10mg"]
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index("idx_mh_user_id").on(table.userId),
  }),
);
