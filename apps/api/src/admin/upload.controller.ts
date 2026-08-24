import {
  Controller,
  Post,
  Param,
  Delete,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  NotFoundException,
  Body,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { eq } from "drizzle-orm";
import { Roles } from "../common/decorators/permissions.decorator";
import { CurrentUser, JwtPayload } from "../common/decorators/current-user.decorator";
import { StorageService } from "../storage/storage.service";
import { db } from "@excelrx/database";
import { cmsMedia, productImages } from "@excelrx/database";

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];

const ALLOWED_DOCUMENT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const MAGIC_SIGNATURES: Record<string, [number, number[]][]> = {
  "image/jpeg": [[0, [0xFF, 0xD8, 0xFF]]],
  "image/png": [[0, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]]],
  "image/webp": [[8, [0x57, 0x45, 0x42, 0x50]]],
  "image/gif": [[0, [0x47, 0x49, 0x46, 0x38]]],
  "application/pdf": [[0, [0x25, 0x50, 0x44, 0x46]]],
};

function verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
  const signatures = MAGIC_SIGNATURES[mimeType];
  if (!signatures) return true;
  return signatures.some(([, expected]) =>
    expected.every((byte, i) => buffer.length > i && buffer[i] === byte),
  );
}

interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@Controller("admin/upload")
export class UploadController {
  constructor(private readonly storageService: StorageService) {}

  @Post("media")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_FILE_SIZE } }))
  @Roles("SuperAdmin", "Admin")
  async uploadMedia(
    @UploadedFile() file: MulterFile,
    @Body() body: { altText?: string },
    @CurrentUser() user: JwtPayload,
  ) {
    if (!file) throw new BadRequestException("No file provided");

    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype) && !ALLOWED_DOCUMENT_TYPES.includes(file.mimetype)) {
      throw new BadRequestException("Invalid file type. Allowed: JPEG, PNG, WebP, GIF, PDF, DOC, DOCX");
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException("File too large. Maximum size is 10MB");
    }

    if (!verifyMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException("File content does not match declared type");
    }

    const folder = ALLOWED_IMAGE_TYPES.includes(file.mimetype) ? "media" : "documents";
    const { url, key } = await this.storageService.uploadFile(file.buffer, file.originalname, file.mimetype, folder);

    const [media] = await db
      .insert(cmsMedia)
      .values({
        filename: file.originalname,
        url,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        altText: body.altText || null,
      })
      .returning();

    if (!media) throw new BadRequestException("Failed to save media record");

    return {
      id: media.id,
      url: media.url,
      filename: media.filename,
      mimeType: media.mimeType,
      sizeBytes: media.sizeBytes,
      altText: media.altText,
    };
  }

  @Post("product/:productId/image")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_FILE_SIZE } }))
  @Roles("SuperAdmin", "Admin")
  async uploadProductImage(
    @UploadedFile() file: MulterFile,
    @Param("productId") productId: string,
    @Body() body: { altText?: string; orderIndex?: string },
    @CurrentUser() user: JwtPayload,
  ) {
    if (!file) throw new BadRequestException("No file provided");
    if (!productId) throw new BadRequestException("Product ID is required");

    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      throw new BadRequestException("Invalid file type. Allowed: JPEG, PNG, WebP, GIF");
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException("File too large. Maximum size is 10MB");
    }

    if (!verifyMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException("File content does not match declared type");
    }

    const { url, key } = await this.storageService.uploadFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      "products",
    );

    const [image] = await db
      .insert(productImages)
      .values({
        productId,
        url,
        altText: body.altText || null,
        orderIndex: parseInt(body.orderIndex || "0"),
      })
      .returning();

    if (!image) throw new BadRequestException("Failed to save product image");

    return {
      id: image.id,
      url: image.url,
      altText: image.altText,
      orderIndex: image.orderIndex,
    };
  }

  @Delete("media/:id")
  @Roles("SuperAdmin", "Admin")
  async deleteMedia(@Param("id") id: string) {
    const [media] = await db
      .select()
      .from(cmsMedia)
      .where(eq(cmsMedia.id, id))
      .limit(1);
    if (!media) throw new NotFoundException("Media not found");
    await this.storageService.deleteByUrl(media.url);
    await db.delete(cmsMedia).where(eq(cmsMedia.id, id));
    return { success: true };
  }

  @Delete("product/image/:id")
  @Roles("SuperAdmin", "Admin")
  async deleteProductImage(@Param("id") id: string) {
    const [image] = await db
      .select()
      .from(productImages)
      .where(eq(productImages.id, id))
      .limit(1);
    if (!image) throw new NotFoundException("Image not found");
    await this.storageService.deleteByUrl(image.url);
    await db.delete(productImages).where(eq(productImages.id, id));
    return { success: true };
  }
}
