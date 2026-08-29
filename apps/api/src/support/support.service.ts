import { Injectable, NotFoundException } from "@nestjs/common";
import { db } from "@excelrx/database";
import { supportTickets, supportTicketReplies } from "@excelrx/database";
import { eq, and, desc } from "drizzle-orm";

@Injectable()
export class SupportService {
  async createTicket(userId: string, data: { subject: string; message: string }) {
    const [ticket] = await db
      .insert(supportTickets)
      .values({ userId, subject: data.subject, message: data.message })
      .returning();
    return ticket;
  }

  async listUserTickets(userId: string) {
    return db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, userId))
      .orderBy(desc(supportTickets.createdAt));
  }

  async getTicket(ticketId: string, userId?: string) {
    const [ticket] = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.id, ticketId))
      .limit(1);

    if (!ticket) throw new NotFoundException("Ticket not found");
    if (userId && ticket.userId !== userId) throw new NotFoundException("Ticket not found");

    const replies = await db
      .select()
      .from(supportTicketReplies)
      .where(eq(supportTicketReplies.ticketId, ticketId))
      .orderBy(desc(supportTicketReplies.createdAt));

    return { ...ticket, replies };
  }

  async addReply(ticketId: string, userId: string, message: string, isAdmin = false) {
    const whereClause = isAdmin
      ? eq(supportTickets.id, ticketId)
      : and(eq(supportTickets.id, ticketId), eq(supportTickets.userId, userId));

    const [ticket] = await db
      .select({ id: supportTickets.id })
      .from(supportTickets)
      .where(whereClause)
      .limit(1);

    if (!ticket) throw new NotFoundException("Ticket not found");

    const [reply] = await db
      .insert(supportTicketReplies)
      .values({ ticketId, userId, message, isAdmin })
      .returning();

    return reply;
  }
}
