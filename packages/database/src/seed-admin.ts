import * as argon2 from "argon2";
import { db } from "./client";
import { users, roles, userRoles } from "./schema";
import { eq } from "drizzle-orm";

interface AdminCliArgs {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
}

function parseCliArgs(): AdminCliArgs {
  const args: AdminCliArgs = {};
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--email=")) args.email = arg.split("=")[1];
    if (arg.startsWith("--password=")) args.password = arg.split("=")[1];
    if (arg.startsWith("--firstName=")) args.firstName = arg.split("=")[1];
    if (arg.startsWith("--lastName=")) args.lastName = arg.split("=")[1];
  }
  return args;
}

export async function seedAdmin() {
  console.log("=== EXCELRX PRODUCTION SUPERADMIN PROVISIONING ===");

  const cliArgs = parseCliArgs();
  const email = (cliArgs.email || process.env.ADMIN_INITIAL_EMAIL || "admin@excelrx.co.uk").toLowerCase().trim();
  const rawPassword = cliArgs.password || process.env.ADMIN_INITIAL_PASSWORD || "ExcelRxAdmin2026!Secure";
  const firstName = cliArgs.firstName || process.env.ADMIN_INITIAL_FIRSTNAME || "Super";
  const lastName = cliArgs.lastName || process.env.ADMIN_INITIAL_LASTNAME || "Admin";

  if (rawPassword.length < 12) {
    throw new Error("Admin password must be at least 12 characters long for production security.");
  }

  // 1. Ensure SuperAdmin role exists
  let [superAdminRole] = await db
    .select()
    .from(roles)
    .where(eq(roles.name, "SuperAdmin"))
    .limit(1);

  if (!superAdminRole) {
    console.log("SuperAdmin role not found. Creating...");
    [superAdminRole] = await db
      .insert(roles)
      .values({
        name: "SuperAdmin",
        description: "Full system control including feature flags and system config",
      })
      .returning();
  }

  // 2. Check if user already exists
  const [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  let userId: string;

  if (existingUser) {
    console.log(`User ${email} already exists (ID: ${existingUser.id}). Updating to SuperAdmin...`);
    userId = existingUser.id;

    const passwordHash = await argon2.hash(rawPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await db
      .update(users)
      .set({
        passwordHash,
        firstName,
        lastName,
        emailVerified: true,
        mustChangePassword: true,
        status: "active",
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  } else {
    console.log(`Creating new SuperAdmin account for: ${email}`);
    const passwordHash = await argon2.hash(rawPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const [newUser] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        firstName,
        lastName,
        emailVerified: true,
        mustChangePassword: true,
        status: "active",
      })
      .returning();

    if (!newUser) throw new Error("Failed to insert SuperAdmin user record.");
    userId = newUser.id;
  }

  // 3. Ensure user is mapped to SuperAdmin role
  const [existingUserRole] = await db
    .select()
    .from(userRoles)
    .where(eq(userRoles.userId, userId))
    .limit(1);

  if (existingUserRole) {
    await db
      .update(userRoles)
      .set({ roleId: superAdminRole!.id })
      .where(eq(userRoles.userId, userId));
  } else {
    await db.insert(userRoles).values({
      userId,
      roleId: superAdminRole!.id,
    });
  }

  console.log(`✅ SuperAdmin ${email} provisioned successfully with SuperAdmin role.`);
  console.log("=== PROVISIONING COMPLETE ===");
}

if (require.main === module) {
  seedAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[seed-admin] Fatal error:", err);
      process.exit(1);
    });
}
