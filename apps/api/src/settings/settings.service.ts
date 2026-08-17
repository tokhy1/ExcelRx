import { Injectable, NotFoundException } from "@nestjs/common";
import { db, schema } from "@excelrx/database";
import { eq } from "drizzle-orm";

const { settings } = schema;

@Injectable()
export class SettingsService {
  async findAll() {
    return db.select().from(settings);
  }

  async findByKey(key: string) {
    const [setting] = await db.select().from(settings).where(eq(settings.key, key));
    if (!setting) {
      throw new NotFoundException(`Setting "${key}" not found`);
    }
    return setting;
  }

  async update(key: string, value: string) {
    const [setting] = await db
      .update(settings)
      .set({ value, updatedAt: new Date() })
      .where(eq(settings.key, key))
      .returning();
    
    if (!setting) {
      throw new NotFoundException(`Setting "${key}" not found`);
    }
    
    return setting;
  }
}
