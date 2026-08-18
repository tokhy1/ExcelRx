import { Injectable, NotFoundException } from "@nestjs/common";
import { db } from "@excelrx/database";
import { notifications, notificationPreferences } from "@excelrx/database";
import { eq, and, desc } from "drizzle-orm";

export interface CreateNotificationDto {
  userId: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

@Injectable()
export class NotificationService {
  async create(notification: CreateNotificationDto) {
    const [created] = await db
      .insert(notifications)
      .values({
        userId: notification.userId,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        data: notification.data || null,
        isRead: false,
        createdAt: new Date(),
      })
      .returning();
    return created;
  }

  async createBulk(notificationList: CreateNotificationDto[]) {
    const values = notificationList.map((n) => ({
      userId: n.userId,
      type: n.type,
      title: n.title,
      message: n.message,
      data: n.data || null,
      isRead: false,
      createdAt: new Date(),
    }));
    return db.insert(notifications).values(values).returning();
  }

  async listForUser(userId: string, limit = 20, offset = 0) {
    return db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async markAsRead(userId: string, notificationId: string) {
    const [updated] = await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, userId),
        ),
      )
      .returning();
    if (!updated) {
      throw new NotFoundException("Notification not found");
    }
    return updated;
  }

  async markAllAsRead(userId: string) {
    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(eq(notifications.userId, userId));
  }

  async getUnreadCount(userId: string) {
    const result = await db
      .select({ count: db.$count(notifications) })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return Number(result[0]?.count ?? 0);
  }

  // ─── Preferences ─────────────────────────────────────

  async getPreferences(userId: string) {
    const [prefs] = await db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId))
      .limit(1);
    if (!prefs) {
      // Create default preferences if none exist
      const [created] = await db
        .insert(notificationPreferences)
        .values({
          userId,
          emailNotifications: true,
          smsNotifications: false,
          orderUpdates: true,
          consultationUpdates: true,
          marketingEmails: false,
        })
        .returning();
      return created;
    }
    return prefs;
  }

  async updatePreferences(userId: string, data: Partial<typeof notificationPreferences.$inferInsert>) {
    const existing = await this.getPreferences(userId);
    const [updated] = await db
      .update(notificationPreferences)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(notificationPreferences.id, existing!.id))
      .returning();
    return updated;
  }
}
