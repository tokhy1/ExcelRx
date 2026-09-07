import { Injectable, Logger } from "@nestjs/common";
import { db } from "@excelrx/database";
import { orders, orderItems, invoices, users } from "@excelrx/database";
import { eq } from "drizzle-orm";
import PDFDocument from "pdfkit";
import { StorageService, StorageKeys } from "@excelrx/storage";

@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);

  constructor(private readonly storageService: StorageService) {}

  async generateInvoice(orderId: string): Promise<string> {
    const [existing] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.orderId, orderId))
      .limit(1);

    if (existing?.pdfUrl) return existing.pdfUrl;

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) throw new Error("Order not found");

    const [customer] = await db
      .select({ firstName: users.firstName, lastName: users.lastName, email: users.email })
      .from(users)
      .where(eq(users.id, order.userId))
      .limit(1);

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));

    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));

    const pdfPromise = new Promise<Buffer>((resolve, reject) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", (err: Error) => reject(err));
    });

    doc.fontSize(20).font("Helvetica-Bold").text("INVOICE", { align: "right" });
    doc.fontSize(10).font("Helvetica").text(`Invoice #: ${order.orderNumber}`);
    doc.text(`Order #: ${order.orderNumber}`);
    doc.text(`Date: ${new Date(order.createdAt!).toLocaleDateString("en-GB")}`);
    doc.text(`Status: ${order.status}`);
    doc.moveDown(1);

    doc.fontSize(12).font("Helvetica-Bold").text("ExcelRx Pharmacy");
    doc.fontSize(10).font("Helvetica").text("UK Registered Pharmacy");
    doc.moveDown(1);

    if (customer) {
      doc.fontSize(10).font("Helvetica-Bold").text("Bill To:");
      doc.fontSize(10).font("Helvetica").text(`${customer.firstName || ""} ${customer.lastName || ""}`.trim() || "Customer");
      doc.text(`${customer.email}`);
      if (order.billingAddress) {
        try {
          const addr = JSON.parse(order.billingAddress);
          if (addr.line1) doc.text(addr.line1);
          if (addr.city) doc.text(`${addr.city}${addr.postcode ? `, ${addr.postcode}` : ""}`);
          if (addr.country) doc.text(addr.country);
        } catch (_e) {
          void _e;
        }
      }
      doc.moveDown(1);
    }

    if (order.shippingAddress) {
      doc.fontSize(10).font("Helvetica-Bold").text("Ship To:");
      doc.fontSize(10).font("Helvetica").text(`${customer?.firstName || ""} ${customer?.lastName || ""}`.trim() || "Customer");
      try {
        const addr = JSON.parse(order.shippingAddress);
        if (addr.line1) doc.text(addr.line1);
        if (addr.city) doc.text(`${addr.city}${addr.postcode ? `, ${addr.postcode}` : ""}`);
        if (addr.country) doc.text(addr.country);
      } catch (_e) {
        void _e;
      }
      doc.moveDown(1);
    }

    doc.fontSize(10).font("Helvetica-Bold").text("Item", 50, doc.y, { continued: true, width: 250 });
    doc.text("Qty", { continued: true, width: 50, align: "right" });
    doc.text("Price", { continued: true, width: 80, align: "right" });
    doc.text("Total", { align: "right" });
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#cccccc");
    doc.moveDown(0.5);

    for (const item of items) {
      const y = doc.y;
      doc.fontSize(10).font("Helvetica").text(item.productName, 50, y, { width: 250 });
      doc.text(String(item.quantity), 300, y, { width: 50, align: "right" });
      doc.text(`£${Number(item.unitPrice).toFixed(2)}`, 350, y, { width: 80, align: "right" });
      doc.text(`£${Number(item.totalPrice).toFixed(2)}`, 430, y, { width: 115, align: "right" });
      doc.moveDown(0.5);
    }

    doc.moveDown(1);
    doc.moveTo(350, doc.y).lineTo(545, doc.y).stroke("#cccccc");
    doc.moveDown(0.5);

    const rightX = 350;
    doc.fontSize(10).font("Helvetica").text("Subtotal:", rightX, doc.y, { width: 80 });
    doc.text(`£${Number(order.subtotal).toFixed(2)}`, rightX + 80, doc.y - 12, { width: 115, align: "right" });
    doc.moveDown(0.3);

    if (Number(order.shippingFee) > 0) {
      doc.text("Shipping:", rightX, doc.y, { width: 80 });
      doc.text(`£${Number(order.shippingFee).toFixed(2)}`, rightX + 80, doc.y - 12, { width: 115, align: "right" });
      doc.moveDown(0.3);
    }

    if (Number(order.vatTotal) > 0) {
      doc.text("VAT:", rightX, doc.y, { width: 80 });
      doc.text(`£${Number(order.vatTotal).toFixed(2)}`, rightX + 80, doc.y - 12, { width: 115, align: "right" });
      doc.moveDown(0.3);
    }

    if (Number(order.discountTotal) > 0) {
      doc.text("Discount:", rightX, doc.y, { width: 80 });
      doc.text(`-£${Number(order.discountTotal).toFixed(2)}`, rightX + 80, doc.y - 12, { width: 115, align: "right" });
      doc.moveDown(0.3);
    }

    doc.moveDown(0.3);
    doc.fontSize(12).font("Helvetica-Bold").text("Total:", rightX, doc.y, { width: 80 });
    doc.fontSize(12).text(`£${Number(order.total).toFixed(2)}`, rightX + 80, doc.y - 15, { width: 115, align: "right" });

    doc.moveDown(4);
    doc.fontSize(9).font("Helvetica").text("ExcelRx — UK Registered Pharmacy", { align: "center" });
    doc.end();

    const pdfBuffer = await pdfPromise;

    const filename = `invoice-${order.orderNumber}.pdf`;
    const { key } = await this.storageService.uploadPrivateFile(pdfBuffer, filename, "application/pdf", "invoices");

    const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;

    await db.insert(invoices).values({
      orderId,
      invoiceNumber,
      pdfUrl: key,
      issuedAt: new Date(),
    });

    return key;
  }

  async getInvoiceByOrderId(orderId: string) {
    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.orderId, orderId))
      .limit(1);

    if (!invoice) return null;
    return invoice;
  }
}
