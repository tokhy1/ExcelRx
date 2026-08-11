/**
 * ExcelRx — Development Seed
 *
 * Seeds ALL data needed for local development and testing:
 *   1. Roles + Permissions (reuses production seed logic)
 *   2. Catalog: categories, products, variants, inventory, treatments
 *   3. CMS: pages, blocks, menus, blog posts
 *   4. Questionnaires: templates + questions
 *
 * All operations are idempotent. Safe to run on container restart.
 *
 * Run with:  pnpm db:seed-dev
 */

import { eq } from "drizzle-orm";
import * as argon2 from "argon2";
import { db } from "./client";
import {
  roles, permissions, rolePermissions, type Role,
  users, userRoles,
  categories, products, productVariants, productImages,
  treatments, treatmentProducts, inventory,
  cmsPages, cmsBlocks, cmsMenus, cmsMenuItems, seoMetadata,
  blogCategories, blogPosts, blogTags, blogPostTags,
  questionnaireTemplates, questionnaireQuestions,
} from "./schema";

// ═══════════════════════════════════════════════════════════════
// Part 1 — Roles + Permissions (identical to seed-prod.ts)
// ═══════════════════════════════════════════════════════════════

type RoleName = "SuperAdmin" | "Admin" | "Doctor" | "Pharmacist" | "Support" | "User";
type Resource = "system" | "users" | "orders" | "prescriptions" | "cms" | "audit" | "feature_flags" | "medical";

const roleSeed: { name: RoleName; description: string }[] = [
  { name: "SuperAdmin", description: "Full system control including feature flags and system config" },
  { name: "Admin", description: "Manage users/roles, orders, refunds, CMS, audit logs" },
  { name: "Doctor", description: "View medical history, approve prescriptions, view orders" },
  { name: "Pharmacist", description: "View limited medical history, mark prescriptions as dispensed" },
  { name: "Support", description: "View orders, issue partial refunds" },
  { name: "User", description: "Self-service: own orders, own medical history (read-only)" },
];

const permissionMatrix: { resource: Resource; action: string; description: string; roles: RoleName[] }[] = [
  { resource: "system", action: "manage_config", description: "Manage system configuration", roles: ["SuperAdmin"] },
  { resource: "system", action: "read", description: "Read system configuration", roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "read", description: "View all users", roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "manage", description: "Create/update/delete users", roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "assign_roles", description: "Assign roles to users", roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "read_self", description: "View own profile", roles: ["User", "Doctor", "Pharmacist", "Support"] },
  { resource: "users", action: "update_self", description: "Update own profile", roles: ["User", "Doctor", "Pharmacist", "Support"] },
  { resource: "medical", action: "read", description: "View all patients' medical history", roles: ["SuperAdmin", "Doctor"] },
  { resource: "medical", action: "read_limited", description: "View limited medical history (active prescriptions only", roles: ["Pharmacist"] },
  { resource: "medical", action: "read_self", description: "View own medical history (read-only)", roles: ["User"] },
  { resource: "prescriptions", action: "read", description: "View prescriptions", roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"] },
  { resource: "prescriptions", action: "approve", description: "Approve prescriptions", roles: ["Doctor"] },
  { resource: "prescriptions", action: "dispense", description: "Mark prescription as dispensed", roles: ["Pharmacist"] },
  { resource: "orders", action: "read", description: "View all orders", roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"] },
  { resource: "orders", action: "read_self", description: "View own orders", roles: ["User"] },
  { resource: "orders", action: "manage_status", description: "Update order status", roles: ["SuperAdmin", "Admin"] },
  { resource: "orders", action: "refund", description: "Issue full refunds", roles: ["SuperAdmin", "Admin"] },
  { resource: "orders", action: "refund_partial", description: "Issue partial refunds", roles: ["SuperAdmin", "Admin", "Support"] },
  { resource: "cms", action: "read", description: "View CMS content", roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"] },
  { resource: "cms", action: "manage", description: "Create/edit/delete CMS content", roles: ["SuperAdmin", "Admin"] },
  { resource: "audit", action: "read", description: "View audit logs", roles: ["SuperAdmin", "Admin"] },
  { resource: "feature_flags", action: "read", description: "View feature flags", roles: ["SuperAdmin"] },
  { resource: "feature_flags", action: "manage", description: "Create/update/delete feature flags", roles: ["SuperAdmin"] },
];

async function seedRoles(): Promise<Map<RoleName, Role>> {
  console.info("→ Seeding roles...");
  const roleMap = new Map<RoleName, Role>();
  const inserted: Role[] = [];
  for (const { name, description } of roleSeed) {
    const [row] = await db
      .insert(roles).values({ name, description, isSystem: true })
      .onConflictDoUpdate({ target: roles.name, set: { description, updatedAt: new Date() } })
      .returning();
    if (row) { roleMap.set(name, row); inserted.push(row); }
  }
  console.info(`✓ ${inserted.length} roles ensured`);
  return roleMap;
}

async function seedPermissions(): Promise<Map<string, { id: string; resource: string; action: string }>> {
  console.info("→ Seeding permissions...");
  const permMap = new Map<string, { id: string; resource: string; action: string }>();
  for (const { resource, action, description } of permissionMatrix) {
    const key = `${resource}:${action}`;
    const [row] = await db
      .insert(permissions).values({ resource, action, description })
      .onConflictDoUpdate({ target: [permissions.resource, permissions.action], set: { description } })
      .returning();
    if (row) permMap.set(key, { id: row.id, resource: row.resource, action: row.action });
  }
  console.info(`✓ ${permMap.size} permissions ensured`);
  return permMap;
}

async function seedRolePermissions(
  roleMap: Map<RoleName, Role>,
  permMap: Map<string, { id: string; resource: string; action: string }>,
): Promise<void> {
  console.info("→ Linking role-permissions...");
  let linked = 0;
  for (const { resource, action, roles: roleNames } of permissionMatrix) {
    const perm = permMap.get(`${resource}:${action}`);
    if (!perm) continue;
    for (const roleName of roleNames) {
      const role = roleMap.get(roleName);
      if (!role) continue;
      await db.insert(rolePermissions).values({ roleId: role.id, permissionId: perm.id }).onConflictDoNothing();
      linked += 1;
    }
  }
  console.info(`✓ ${linked} role-permission links ensured`);
}

// ═══════════════════════════════════════════════════════════════
// Part 2 — Catalog (categories, products, variants, inventory)
// ═══════════════════════════════════════════════════════════════

async function seedCatalog() {
  console.info("→ Seeding catalog categories...");

  const [hairLoss] = await db.insert(categories).values({ name: "Hair Loss", slug: "hair-loss", orderIndex: 1 }).onConflictDoUpdate({ target: categories.slug, set: { name: "Hair Loss" } }).returning();
  const [sexualHealth] = await db.insert(categories).values({ name: "Sexual Health", slug: "sexual-health", orderIndex: 2 }).onConflictDoUpdate({ target: categories.slug, set: { name: "Sexual Health" } }).returning();
  const [skinCare] = await db.insert(categories).values({ name: "Skin Care", slug: "skin-care", orderIndex: 3 }).onConflictDoUpdate({ target: categories.slug, set: { name: "Skin Care" } }).returning();
  const [weightLoss] = await db.insert(categories).values({ name: "Weight Management", slug: "weight-management", orderIndex: 4 }).onConflictDoUpdate({ target: categories.slug, set: { name: "Weight Management" } }).returning();
  const [mentalHealth] = await db.insert(categories).values({ name: "Mental Health", slug: "mental-health", orderIndex: 5 }).onConflictDoUpdate({ target: categories.slug, set: { name: "Mental Health" } }).returning();
  const [allergies] = await db.insert(categories).values({ name: "Allergies", slug: "allergies", orderIndex: 6 }).onConflictDoUpdate({ target: categories.slug, set: { name: "Allergies" } }).returning();

  console.info("→ Seeding treatments...");

  const treatFin = await db.insert(treatments).values({ name: "Finasteride", slug: "finasteride", description: "Effective treatment for male pattern baldness. Finasteride works by reducing DHT levels, helping to prevent further hair loss and promote regrowth.", categoryId: hairLoss!.id, status: "active" }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Finasteride" } }).returning().then(r => r[0]);
  const treatMinox = await db.insert(treatments).values({ name: "Minoxidil", slug: "minoxidil", description: "Topical treatment for hair loss available as a solution or foam. Suitable for both men and women experiencing pattern hair loss.", categoryId: hairLoss!.id, status: "active" }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Minoxidil" } }).returning().then(r => r[0]);
  const treatEd = await db.insert(treatments).values({ name: "Erectile Dysfunction", slug: "erectile-dysfunction", description: "Discrete and effective treatments for erectile dysfunction, including sildenafil and tadalafil. Free online consultation included.", categoryId: sexualHealth!.id, status: "active" }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Erectile Dysfunction" } }).returning().then(r => r[0]);
  const treatAcne = await db.insert(treatments).values({ name: "Acne", slug: "acne", description: "Prescription-strength acne treatments including topical and oral medications. Start with a free consultation.", categoryId: skinCare!.id, status: "active" }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Acne" } }).returning().then(r => r[0]);
  const treatWegovy = await db.insert(treatments).values({ name: "Weight Loss", slug: "weight-loss", description: "Medically supervised weight loss treatments including semaglutide-based options. Begin with a free consultation.", categoryId: weightLoss!.id, status: "active" }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Weight Loss" } }).returning().then(r => r[0]);

  console.info("→ Seeding products...");

  const prodFin = await db.insert(products).values({ name: "Finasteride 1mg Tablets", slug: "finasteride-1mg-tablets", description: "Generic finasteride 1mg tablets for the treatment of male pattern baldness. Reduces DHT levels to prevent hair loss.", isPrescriptionOnly: true, categoryId: hairLoss!.id, status: "active" }).onConflictDoUpdate({ target: products.slug, set: { name: "Finasteride 1mg Tablets" } }).returning().then(r => r[0]);
  const prodMinox = await db.insert(products).values({ name: "Minoxidil 5% Solution", slug: "minoxidil-5-solution", description: "Topical minoxidil solution for the treatment of hair loss. Apply directly to the scalp twice daily for best results.", isPrescriptionOnly: false, categoryId: hairLoss!.id, status: "active" }).onConflictDoUpdate({ target: products.slug, set: { name: "Minoxidil 5% Solution" } }).returning().then(r => r[0]);
  const prodSild = await db.insert(products).values({ name: "Sildenafil 50mg Tablets", slug: "sildenafil-50mg-tablets", description: "Effective treatment for erectile dysfunction. Take one tablet approximately 30-60 minutes before sexual activity.", isPrescriptionOnly: true, categoryId: sexualHealth!.id, status: "active" }).onConflictDoUpdate({ target: products.slug, set: { name: "Sildenafil 50mg Tablets" } }).returning().then(r => r[0]);
  const prodTada = await db.insert(products).values({ name: "Tadalafil 10mg Tablets", slug: "tadalafil-10mg-tablets", description: "Longer-lasting ED treatment. Effects can last up to 36 hours, giving greater flexibility than other options.", isPrescriptionOnly: true, categoryId: sexualHealth!.id, status: "active" }).onConflictDoUpdate({ target: products.slug, set: { name: "Tadalafil 10mg Tablets" } }).returning().then(r => r[0]);
  const prodCet = await db.insert(products).values({ name: "Cetirizine 10mg Tablets", slug: "cetirizine-10mg-tablets", description: "Non-drowsy antihistamine for the relief of hay fever and allergy symptoms. One tablet daily provides 24-hour relief.", isPrescriptionOnly: false, categoryId: allergies!.id, status: "active" }).onConflictDoUpdate({ target: products.slug, set: { name: "Cetirizine 10mg Tablets" } }).returning().then(r => r[0]);

  console.info("→ Seeding product variants...");

  if (prodFin) {
    const [v1] = await db.insert(productVariants).values({ productId: prodFin.id, sku: "FIN-001-28", strength: "1mg", packSize: "28 tablets", price: "19.99", compareAtPrice: "29.99", status: "active" }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "19.99" } }).returning();
    if (v1) await db.insert(inventory).values({ variantId: v1.id, quantity: 150, lowStockThreshold: 20 }).onConflictDoNothing();
    const [v2] = await db.insert(productVariants).values({ productId: prodFin.id, sku: "FIN-001-84", strength: "1mg", packSize: "84 tablets", price: "49.99", compareAtPrice: "69.99", status: "active" }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "49.99" } }).returning();
    if (v2) await db.insert(inventory).values({ variantId: v2.id, quantity: 100, lowStockThreshold: 15 }).onConflictDoNothing();
  }
  if (prodMinox) {
    const [v3] = await db.insert(productVariants).values({ productId: prodMinox.id, sku: "MIN-005-1", strength: "5%", packSize: "60ml solution", price: "14.99", status: "active" }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "14.99" } }).returning();
    if (v3) await db.insert(inventory).values({ variantId: v3.id, quantity: 200, lowStockThreshold: 25 }).onConflictDoNothing();
  }
  if (prodSild) {
    const [v4] = await db.insert(productVariants).values({ productId: prodSild.id, sku: "SIL-050-4", strength: "50mg", packSize: "4 tablets", price: "12.99", compareAtPrice: "19.99", status: "active" }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "12.99" } }).returning();
    if (v4) await db.insert(inventory).values({ variantId: v4.id, quantity: 300, lowStockThreshold: 30 }).onConflictDoNothing();
    const [v5] = await db.insert(productVariants).values({ productId: prodSild.id, sku: "SIL-050-8", strength: "50mg", packSize: "8 tablets", price: "21.99", compareAtPrice: "34.99", status: "active" }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "21.99" } }).returning();
    if (v5) await db.insert(inventory).values({ variantId: v5.id, quantity: 250, lowStockThreshold: 25 }).onConflictDoNothing();
  }
  if (prodTada) {
    const [v6] = await db.insert(productVariants).values({ productId: prodTada.id, sku: "TAD-010-4", strength: "10mg", packSize: "4 tablets", price: "14.99", status: "active" }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "14.99" } }).returning();
    if (v6) await db.insert(inventory).values({ variantId: v6.id, quantity: 200, lowStockThreshold: 20 }).onConflictDoNothing();
  }
  if (prodCet) {
    const [v7] = await db.insert(productVariants).values({ productId: prodCet.id, sku: "CET-010-30", strength: "10mg", packSize: "30 tablets", price: "4.99", status: "active" }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "4.99" } }).returning();
    if (v7) await db.insert(inventory).values({ variantId: v7.id, quantity: 500, lowStockThreshold: 50 }).onConflictDoNothing();
  }

  // Treatment ↔ Product links
  if (treatFin && prodFin) await db.insert(treatmentProducts).values({ treatmentId: treatFin.id, productId: prodFin.id }).onConflictDoNothing();
  if (treatMinox && prodMinox) await db.insert(treatmentProducts).values({ treatmentId: treatMinox.id, productId: prodMinox.id }).onConflictDoNothing();
  if (treatEd && prodSild) await db.insert(treatmentProducts).values({ treatmentId: treatEd.id, productId: prodSild.id }).onConflictDoNothing();
  if (treatEd && prodTada) await db.insert(treatmentProducts).values({ treatmentId: treatEd.id, productId: prodTada.id }).onConflictDoNothing();

  console.info("✓ Catalog seed complete");
}

// ═══════════════════════════════════════════════════════════════
// Part 3 — CMS (pages, blocks, menus, blog)
// ═══════════════════════════════════════════════════════════════

async function seedCms() {
  console.info("→ Seeding CMS pages...");

  const homePage = await db.insert(cmsPages).values({ title: "Home", slug: "home", content: { html: "<h2>Welcome to ExcelRx</h2><p>Your trusted online pharmacy.</p>" }, status: "published", publishedAt: new Date() }).onConflictDoUpdate({ target: cmsPages.slug, set: { title: "Home" } }).returning().then(r => r[0]);

  if (homePage) {
    await db.insert(cmsBlocks).values({ pageId: homePage.id, type: "hero", data: { heading: "Your Health, Delivered", subheading: "UK-registered doctors, free consultations, discreet delivery." }, orderIndex: 0 }).onConflictDoNothing();
    await db.insert(cmsBlocks).values({ pageId: homePage.id, type: "faq", data: { title: "Frequently Asked Questions", faqs: [{ q: "How does the online consultation work?", a: "Complete a short medical questionnaire reviewed by one of our UK-registered doctors. If approved, your treatment is dispatched the same day." }, { q: "Are the medications genuine?", a: "Yes. All our medications are sourced from MHRA-approved suppliers and dispensed by GPhC-registered pharmacists." }, { q: "Is the consultation really free?", a: "Yes. The online consultation is completely free with no obligation to purchase." }] }, orderIndex: 1 }).onConflictDoNothing();
    await db.insert(seoMetadata).values({ entityType: "cms_page", entityId: homePage.id, title: "ExcelRx — Online Pharmacy & Prescriptions", description: "Get expert medical consultations, prescriptions, and treatments delivered discreetly." }).onConflictDoNothing();
  }

  await db.insert(cmsPages).values({ title: "About Us", slug: "about", content: { html: "<h2>About ExcelRx</h2><p>We are a UK-regulated online pharmacy providing safe, convenient access to prescription treatments.</p>" }, status: "published", publishedAt: new Date() }).onConflictDoUpdate({ target: cmsPages.slug, set: { title: "About Us" } }).returning();
  await db.insert(cmsPages).values({ title: "Privacy Policy", slug: "privacy-policy", content: { html: "<h2>Privacy Policy</h2><p>We take your privacy seriously. This policy explains how we collect, use, and protect your personal data.</p>" }, status: "published", publishedAt: new Date() }).onConflictDoUpdate({ target: cmsPages.slug, set: { title: "Privacy Policy" } }).returning();
  await db.insert(cmsPages).values({ title: "Terms & Conditions", slug: "terms", content: { html: "<h2>Terms & Conditions</h2><p>Please read these terms carefully before using our service.</p>" }, status: "published", publishedAt: new Date() }).onConflictDoUpdate({ target: cmsPages.slug, set: { title: "Terms & Conditions" } }).returning();

  console.info("→ Seeding menus...");
  const mainMenu = await db.insert(cmsMenus).values({ identifier: "main_nav", name: "Main Navigation" }).onConflictDoUpdate({ target: cmsMenus.identifier, set: { name: "Main Navigation" } }).returning().then(r => r[0]);
  if (mainMenu) {
    for (const item of [{ label: "Treatments", url: "/treatments", orderIndex: 0 }, { label: "Products", url: "/products", orderIndex: 1 }, { label: "Blog", url: "/blog", orderIndex: 2 }, { label: "About", url: "/about", orderIndex: 3 }]) {
      await db.insert(cmsMenuItems).values({ menuId: mainMenu.id, ...item }).onConflictDoNothing();
    }
  }

  console.info("→ Seeding blog content...");
  const [catHealth] = await db.insert(blogCategories).values({ name: "Health Guides", slug: "health-guides" }).onConflictDoUpdate({ target: blogCategories.slug, set: { name: "Health Guides" } }).returning();
  await db.insert(blogCategories).values({ name: "Medication Info", slug: "medication-info" }).onConflictDoUpdate({ target: blogCategories.slug, set: { name: "Medication Info" } }).returning();

  if (catHealth) {
    const post = await db.insert(blogPosts).values({ title: "Understanding Hair Loss: Causes and Treatments", slug: "understanding-hair-loss", content: { html: "<p>Hair loss affects millions of men and women in the UK.</p>" }, excerpt: "Learn about the causes of hair loss and the most effective treatments available through ExcelRx.", categoryId: catHealth.id, status: "published", publishedAt: new Date(), readingTimeMinutes: 4 }).onConflictDoUpdate({ target: blogPosts.slug, set: { title: "Understanding Hair Loss: Causes and Treatments" } }).returning().then(r => r[0]);
    if (post) {
      const [tag1] = await db.insert(blogTags).values({ name: "Hair Loss", slug: "hair-loss" }).onConflictDoUpdate({ target: blogTags.slug, set: { name: "Hair Loss" } }).returning();
      if (tag1) await db.insert(blogPostTags).values({ postId: post.id, tagId: tag1.id }).onConflictDoNothing();
    }
    await db.insert(blogPosts).values({ title: "Online Pharmacy Safety: What to Look For", slug: "online-pharmacy-safety", content: { html: "<p>When choosing an online pharmacy, safety should be your top priority.</p>" }, excerpt: "Essential tips for identifying a safe and legitimate online pharmacy in the UK.", categoryId: catHealth.id, status: "published", publishedAt: new Date(), readingTimeMinutes: 3 }).onConflictDoUpdate({ target: blogPosts.slug, set: { title: "Online Pharmacy Safety: What to Look For" } }).returning();
  }
  console.info("✓ CMS seed complete");
}

// ═══════════════════════════════════════════════════════════════
// Part 4 — Questionnaires
// ═══════════════════════════════════════════════════════════════

async function seedQuestionnaires() {
  console.info("→ Seeding Questionnaires...");

  const [finasteride] = await db.select().from(treatments).where(eq(treatments.slug, "finasteride")).limit(1);
  if (!finasteride) {
    console.warn("Finasteride treatment not found — skipping questionnaire seed (catalog must seed first).");
    return;
  }

  let [template] = await db.select().from(questionnaireTemplates).where(eq(questionnaireTemplates.title, "Hair Loss Assessment")).limit(1);
  if (!template) {
    [template] = await db.insert(questionnaireTemplates).values({ treatmentId: finasteride.id, title: "Hair Loss Assessment", version: 1, isActive: true }).returning();
    console.info("  Created new Hair Loss Assessment template");
  } else {
    console.info("  Found existing Hair Loss Assessment template");
  }
  if (!template) throw new Error("Failed to create template");

  // Clear + re-insert for idempotency
  await db.delete(questionnaireQuestions).where(eq(questionnaireQuestions.templateId, template.id));

  const questionsToInsert = [
    { templateId: template.id, questionText: "Are you currently pregnant or breastfeeding?", type: "boolean", options: null, isRequired: true, orderIndex: 0, flagRules: [{ operator: "equals", value: true, action: "reject", message: "This treatment is not suitable during pregnancy" }] },
    { templateId: template.id, questionText: "How long have you been experiencing hair loss?", type: "single_choice", options: [{ label: "Less than 6 months", value: "lt6" }, { label: "6-12 months", value: "6to12" }, { label: "1-2 years", value: "1to2" }, { label: "More than 2 years", value: "gt2" }], isRequired: true, orderIndex: 1, flagRules: null },
    { templateId: template.id, questionText: "Have you been diagnosed with any scalp conditions?", type: "single_choice", options: [{ label: "No", value: "no" }, { label: "Psoriasis", value: "psoriasis" }, { label: "Seborrheic Dermatitis", value: "dermatitis" }, { label: "Other", value: "other" }], isRequired: true, orderIndex: 2, flagRules: [{ operator: "in", value: ["psoriasis", "dermatitis"], action: "refer", message: "Scalp condition detected - needs doctor review" }] },
    { templateId: template.id, questionText: "List any medications you are currently taking", type: "text", options: null, isRequired: false, orderIndex: 3, flagRules: null },
  ];

  await db.insert(questionnaireQuestions).values(questionsToInsert);
  console.info(`  Inserted ${questionsToInsert.length} questions`);
  console.info("✓ Questionnaire seed complete");
}

// ═══════════════════════════════════════════════════════════════
// Main
// ═══════════════════════════════════════════════════════════════

async function seedAdminUser() {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, "admin@excelrx.com")).limit(1);
  if (existing) return;

  const hash = await argon2.hash("admin123", { memoryCost: 65536, timeCost: 3, parallelism: 4 });

  const [user] = await db
    .insert(users)
    .values({
      email: "admin@excelrx.com",
      passwordHash: hash,
      firstName: "Super",
      lastName: "Admin",
      status: "active",
      emailVerified: true,
    })
    .returning();

  const [superAdminRole] = await db.select({ id: roles.id }).from(roles).where(eq(roles.name, "SuperAdmin")).limit(1);
  if (superAdminRole) {
    await db.insert(userRoles).values({ userId: user.id, roleId: superAdminRole.id });
  }

  console.info("  ✅ Seeded admin user: admin@excelrx.com / admin123");
}

async function main() {
  console.info("=== ExcelRx Development Seed ===");
  console.info("Seeding: roles + permissions + catalog + CMS + questionnaires");
  try {
    // 1. Production-essential data first
    const roleMap = await seedRoles();
    const permMap = await seedPermissions();
    await seedRolePermissions(roleMap, permMap);
    await seedAdminUser();
    // 2. Development/demo data
    await seedCatalog();
    await seedCms();
    await seedQuestionnaires();
    console.info("✅ Development seed complete");
    process.exit(0);
  } catch (err) {
    console.error("❌ Development seed failed:", err);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("❌ Unhandled seed error:", err);
  process.exit(1);
});
