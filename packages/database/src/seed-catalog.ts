import { db } from "./client";
import {
  categories,
  products,
  productVariants,
  productImages,
  treatments,
  treatmentProducts,
  inventory,
  cmsPages,
  cmsBlocks,
  cmsMenus,
  cmsMenuItems,
  cmsMedia,
  seoMetadata,
  blogCategories,
  blogPosts,
  blogTags,
  blogPostTags,
} from "./schema";

async function seedCatalog() {
  console.info("→ Seeding catalog categories...");

  const [hairLoss] = await db.insert(categories).values({
    name: "Hair Loss",
    slug: "hair-loss",
    orderIndex: 1,
  }).onConflictDoUpdate({ target: categories.slug, set: { name: "Hair Loss" } }).returning();

  const [sexualHealth] = await db.insert(categories).values({
    name: "Sexual Health",
    slug: "sexual-health",
    orderIndex: 2,
  }).onConflictDoUpdate({ target: categories.slug, set: { name: "Sexual Health" } }).returning();

  const [skinCare] = await db.insert(categories).values({
    name: "Skin Care",
    slug: "skin-care",
    orderIndex: 3,
  }).onConflictDoUpdate({ target: categories.slug, set: { name: "Skin Care" } }).returning();

  const [weightLoss] = await db.insert(categories).values({
    name: "Weight Management",
    slug: "weight-management",
    orderIndex: 4,
  }).onConflictDoUpdate({ target: categories.slug, set: { name: "Weight Management" } }).returning();

  const [mentalHealth] = await db.insert(categories).values({
    name: "Mental Health",
    slug: "mental-health",
    orderIndex: 5,
  }).onConflictDoUpdate({ target: categories.slug, set: { name: "Mental Health" } }).returning();

  const [allergies] = await db.insert(categories).values({
    name: "Allergies",
    slug: "allergies",
    orderIndex: 6,
  }).onConflictDoUpdate({ target: categories.slug, set: { name: "Allergies" } }).returning();

  console.info("→ Seeding treatments...");

  const treatFin = await db.insert(treatments).values({
    name: "Finasteride",
    slug: "finasteride",
    description: "Effective treatment for male pattern baldness. Finasteride works by reducing DHT levels, helping to prevent further hair loss and promote regrowth.",
    categoryId: hairLoss!.id,
    status: "active",
  }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Finasteride" } }).returning().then(r => r[0]);

  const treatMinox = await db.insert(treatments).values({
    name: "Minoxidil",
    slug: "minoxidil",
    description: "Topical treatment for hair loss available as a solution or foam. Suitable for both men and women experiencing pattern hair loss.",
    categoryId: hairLoss!.id,
    status: "active",
  }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Minoxidil" } }).returning().then(r => r[0]);

  const treatEd = await db.insert(treatments).values({
    name: "Erectile Dysfunction",
    slug: "erectile-dysfunction",
    description: "Discrete and effective treatments for erectile dysfunction, including sildenafil and tadalafil. Free online consultation included.",
    categoryId: sexualHealth!.id,
    status: "active",
  }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Erectile Dysfunction" } }).returning().then(r => r[0]);

  const treatAcne = await db.insert(treatments).values({
    name: "Acne",
    slug: "acne",
    description: "Prescription-strength acne treatments including topical and oral medications. Start with a free consultation.",
    categoryId: skinCare!.id,
    status: "active",
  }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Acne" } }).returning().then(r => r[0]);

  const treatWegovy = await db.insert(treatments).values({
    name: "Weight Loss",
    slug: "weight-loss",
    description: "Medically supervised weight loss treatments including semaglutide-based options. Begin with a free consultation.",
    categoryId: weightLoss!.id,
    status: "active",
  }).onConflictDoUpdate({ target: treatments.slug, set: { name: "Weight Loss" } }).returning().then(r => r[0]);

  console.info("→ Seeding products...");

  const prodFin = await db.insert(products).values({
    name: "Finasteride 1mg Tablets",
    slug: "finasteride-1mg-tablets",
    description: "Generic finasteride 1mg tablets for the treatment of male pattern baldness. Reduces DHT levels to prevent hair loss.",
    isPrescriptionOnly: true,
    categoryId: hairLoss!.id,
    status: "active",
  }).onConflictDoUpdate({ target: products.slug, set: { name: "Finasteride 1mg Tablets" } }).returning().then(r => r[0]);

  const prodMinox = await db.insert(products).values({
    name: "Minoxidil 5% Solution",
    slug: "minoxidil-5-solution",
    description: "Topical minoxidil solution for the treatment of hair loss. Apply directly to the scalp twice daily for best results.",
    isPrescriptionOnly: false,
    categoryId: hairLoss!.id,
    status: "active",
  }).onConflictDoUpdate({ target: products.slug, set: { name: "Minoxidil 5% Solution" } }).returning().then(r => r[0]);

  const prodSild = await db.insert(products).values({
    name: "Sildenafil 50mg Tablets",
    slug: "sildenafil-50mg-tablets",
    description: "Effective treatment for erectile dysfunction. Take one tablet approximately 30-60 minutes before sexual activity.",
    isPrescriptionOnly: true,
    categoryId: sexualHealth!.id,
    status: "active",
  }).onConflictDoUpdate({ target: products.slug, set: { name: "Sildenafil 50mg Tablets" } }).returning().then(r => r[0]);

  const prodTada = await db.insert(products).values({
    name: "Tadalafil 10mg Tablets",
    slug: "tadalafil-10mg-tablets",
    description: "Longer-lasting ED treatment. Effects can last up to 36 hours, giving greater flexibility than other options.",
    isPrescriptionOnly: true,
    categoryId: sexualHealth!.id,
    status: "active",
  }).onConflictDoUpdate({ target: products.slug, set: { name: "Tadalafil 10mg Tablets" } }).returning().then(r => r[0]);

  const prodCet = await db.insert(products).values({
    name: "Cetirizine 10mg Tablets",
    slug: "cetirizine-10mg-tablets",
    description: "Non-drowsy antihistamine for the relief of hay fever and allergy symptoms. One tablet daily provides 24-hour relief.",
    isPrescriptionOnly: false,
    categoryId: allergies!.id,
    status: "active",
  }).onConflictDoUpdate({ target: products.slug, set: { name: "Cetirizine 10mg Tablets" } }).returning().then(r => r[0]);

  console.info("→ Seeding product variants...");

  if (prodFin) {
    const [v1] = await db.insert(productVariants).values({
      productId: prodFin.id,
      sku: "FIN-001-28",
      strength: "1mg",
      packSize: "28 tablets",
      price: "19.99",
      compareAtPrice: "29.99",
      status: "active",
    }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "19.99" } }).returning();
    if (v1) await db.insert(inventory).values({ variantId: v1.id, quantity: 150, lowStockThreshold: 20 }).onConflictDoNothing();

    const [v2] = await db.insert(productVariants).values({
      productId: prodFin.id,
      sku: "FIN-001-84",
      strength: "1mg",
      packSize: "84 tablets",
      price: "49.99",
      compareAtPrice: "69.99",
      status: "active",
    }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "49.99" } }).returning();
    if (v2) await db.insert(inventory).values({ variantId: v2.id, quantity: 100, lowStockThreshold: 15 }).onConflictDoNothing();
  }

  if (prodMinox) {
    const [v3] = await db.insert(productVariants).values({
      productId: prodMinox.id,
      sku: "MIN-005-1",
      strength: "5%",
      packSize: "60ml solution",
      price: "14.99",
      status: "active",
    }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "14.99" } }).returning();
    if (v3) await db.insert(inventory).values({ variantId: v3.id, quantity: 200, lowStockThreshold: 25 }).onConflictDoNothing();
  }

  if (prodSild) {
    const [v4] = await db.insert(productVariants).values({
      productId: prodSild.id,
      sku: "SIL-050-4",
      strength: "50mg",
      packSize: "4 tablets",
      price: "12.99",
      compareAtPrice: "19.99",
      status: "active",
    }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "12.99" } }).returning();
    if (v4) await db.insert(inventory).values({ variantId: v4.id, quantity: 300, lowStockThreshold: 30 }).onConflictDoNothing();

    const [v5] = await db.insert(productVariants).values({
      productId: prodSild.id,
      sku: "SIL-050-8",
      strength: "50mg",
      packSize: "8 tablets",
      price: "21.99",
      compareAtPrice: "34.99",
      status: "active",
    }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "21.99" } }).returning();
    if (v5) await db.insert(inventory).values({ variantId: v5.id, quantity: 250, lowStockThreshold: 25 }).onConflictDoNothing();
  }

  if (prodTada) {
    const [v6] = await db.insert(productVariants).values({
      productId: prodTada.id,
      sku: "TAD-010-4",
      strength: "10mg",
      packSize: "4 tablets",
      price: "14.99",
      status: "active",
    }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "14.99" } }).returning();
    if (v6) await db.insert(inventory).values({ variantId: v6.id, quantity: 200, lowStockThreshold: 20 }).onConflictDoNothing();
  }

  if (prodCet) {
    const [v7] = await db.insert(productVariants).values({
      productId: prodCet.id,
      sku: "CET-010-30",
      strength: "10mg",
      packSize: "30 tablets",
      price: "4.99",
      status: "active",
    }).onConflictDoUpdate({ target: productVariants.sku, set: { price: "4.99" } }).returning();
    if (v7) await db.insert(inventory).values({ variantId: v7.id, quantity: 500, lowStockThreshold: 50 }).onConflictDoNothing();
  }

  if (treatFin && prodFin) {
    await db.insert(treatmentProducts).values({ treatmentId: treatFin.id, productId: prodFin.id }).onConflictDoNothing();
  }
  if (treatMinox && prodMinox) {
    await db.insert(treatmentProducts).values({ treatmentId: treatMinox.id, productId: prodMinox.id }).onConflictDoNothing();
  }
  if (treatEd && prodSild) {
    await db.insert(treatmentProducts).values({ treatmentId: treatEd.id, productId: prodSild.id }).onConflictDoNothing();
  }
  if (treatEd && prodTada) {
    await db.insert(treatmentProducts).values({ treatmentId: treatEd.id, productId: prodTada.id }).onConflictDoNothing();
  }

  console.info("✓ Catalog seed complete");
}

async function seedCms() {
  console.info("→ Seeding CMS pages...");

  const homePage = await db.insert(cmsPages).values({
    title: "Home",
    slug: "home",
    content: { html: "<h2>Welcome to ExcelRx</h2><p>Your trusted online pharmacy.</p>" },
    status: "published",
    publishedAt: new Date(),
  }).onConflictDoUpdate({ target: cmsPages.slug, set: { title: "Home" } }).returning().then(r => r[0]);

  if (homePage) {
    await db.insert(cmsBlocks).values({
      pageId: homePage.id,
      type: "hero",
      data: { heading: "Your Health, Delivered", subheading: "UK-registered doctors, free consultations, discreet delivery." },
      orderIndex: 0,
    }).onConflictDoNothing();

    await db.insert(cmsBlocks).values({
      pageId: homePage.id,
      type: "faq",
      data: {
        title: "Frequently Asked Questions",
        faqs: [
          { q: "How does the online consultation work?", a: "Complete a short medical questionnaire reviewed by one of our UK-registered doctors. If approved, your treatment is dispatched the same day." },
          { q: "Are the medications genuine?", a: "Yes. All our medications are sourced from MHRA-approved suppliers and dispensed by GPhC-registered pharmacists." },
          { q: "Is the consultation really free?", a: "Yes. The online consultation is completely free with no obligation to purchase." },
        ],
      },
      orderIndex: 1,
    }).onConflictDoNothing();

    await db.insert(seoMetadata).values({
      entityType: "cms_page",
      entityId: homePage.id,
      title: "ExcelRx — Online Pharmacy & Prescriptions",
      description: "Get expert medical consultations, prescriptions, and treatments delivered discreetly.",
    }).onConflictDoNothing();
  }

  const aboutPage = await db.insert(cmsPages).values({
    title: "About Us",
    slug: "about",
    content: { html: "<h2>About ExcelRx</h2><p>We are a UK-regulated online pharmacy providing safe, convenient access to prescription treatments.</p>" },
    status: "published",
    publishedAt: new Date(),
  }).onConflictDoUpdate({ target: cmsPages.slug, set: { title: "About Us" } }).returning().then(r => r[0]);

  const privacyPage = await db.insert(cmsPages).values({
    title: "Privacy Policy",
    slug: "privacy-policy",
    content: { html: "<h2>Privacy Policy</h2><p>We take your privacy seriously. This policy explains how we collect, use, and protect your personal data.</p>" },
    status: "published",
    publishedAt: new Date(),
  }).onConflictDoUpdate({ target: cmsPages.slug, set: { title: "Privacy Policy" } }).returning().then(r => r[0]);

  const termsPage = await db.insert(cmsPages).values({
    title: "Terms & Conditions",
    slug: "terms",
    content: { html: "<h2>Terms & Conditions</h2><p>Please read these terms carefully before using our service.</p>" },
    status: "published",
    publishedAt: new Date(),
  }).onConflictDoUpdate({ target: cmsPages.slug, set: { title: "Terms & Conditions" } }).returning().then(r => r[0]);

  console.info("→ Seeding menus...");

  const mainMenu = await db.insert(cmsMenus).values({
    identifier: "main_nav",
    name: "Main Navigation",
  }).onConflictDoUpdate({ target: cmsMenus.identifier, set: { name: "Main Navigation" } }).returning().then(r => r[0]);

  if (mainMenu) {
    const menuItems = [
      { label: "Treatments", url: "/treatments", orderIndex: 0 },
      { label: "Products", url: "/products", orderIndex: 1 },
      { label: "Blog", url: "/blog", orderIndex: 2 },
      { label: "About", url: "/about", orderIndex: 3 },
    ];
    for (const item of menuItems) {
      await db.insert(cmsMenuItems).values({ menuId: mainMenu.id, ...item }).onConflictDoNothing();
    }
  }

  console.info("→ Seeding blog content...");

  const [catHealth] = await db.insert(blogCategories).values({
    name: "Health Guides",
    slug: "health-guides",
  }).onConflictDoUpdate({ target: blogCategories.slug, set: { name: "Health Guides" } }).returning();

  const [catMeds] = await db.insert(blogCategories).values({
    name: "Medication Info",
    slug: "medication-info",
  }).onConflictDoUpdate({ target: blogCategories.slug, set: { name: "Medication Info" } }).returning();

  if (catHealth) {
    const post = await db.insert(blogPosts).values({
      title: "Understanding Hair Loss: Causes and Treatments",
      slug: "understanding-hair-loss",
      content: { html: "<p>Hair loss affects millions of men and women in the UK. Understanding the causes can help you find the right treatment.</p><p>Common causes include genetics, hormonal changes, stress, and nutritional deficiencies.</p><h3>Available Treatments</h3><p>Finasteride and Minoxidil are two of the most effective treatments available. Finasteride works by reducing DHT levels, while Minoxidil stimulates hair follicles directly.</p>" },
      excerpt: "Learn about the causes of hair loss and the most effective treatments available through ExcelRx.",
      categoryId: catHealth.id,
      status: "published",
      publishedAt: new Date(),
      readingTimeMinutes: 4,
    }).onConflictDoUpdate({ target: blogPosts.slug, set: { title: "Understanding Hair Loss: Causes and Treatments" } }).returning().then(r => r[0]);

    if (post) {
      const [tag1] = await db.insert(blogTags).values({ name: "Hair Loss", slug: "hair-loss" }).onConflictDoUpdate({ target: blogTags.slug, set: { name: "Hair Loss" } }).returning();
      if (tag1) await db.insert(blogPostTags).values({ postId: post.id, tagId: tag1.id }).onConflictDoNothing();
    }
  }

  if (catHealth) {
    const post2 = await db.insert(blogPosts).values({
      title: "Online Pharmacy Safety: What to Look For",
      slug: "online-pharmacy-safety",
      content: { html: "<p>When choosing an online pharmacy, safety should be your top priority. Here's what to look for to ensure you're using a legitimate service.</p>" },
      excerpt: "Essential tips for identifying a safe and legitimate online pharmacy in the UK.",
      categoryId: catHealth.id,
      status: "published",
      publishedAt: new Date(),
      readingTimeMinutes: 3,
    }).onConflictDoUpdate({ target: blogPosts.slug, set: { title: "Online Pharmacy Safety: What to Look For" } }).returning().then(r => r[0]);
  }

  console.info("✓ CMS seed complete");
}

async function main() {
  console.info("=== ExcelRx Catalog & CMS Seed ===");
  try {
    await seedCatalog();
    await seedCms();
    console.info("✅ Seed complete");
  } catch (err) {
    console.error("❌ Seed failed:", err);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("❌ Unhandled seed error:", err);
  process.exit(1);
});
