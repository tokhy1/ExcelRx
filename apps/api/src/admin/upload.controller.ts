import {
  Controller,
  Post,
  Param,
  Delete,
  Query,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  NotFoundException,
  Body,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { eq, or } from "drizzle-orm";
import { Roles } from "../common/decorators/permissions.decorator";
import { CurrentUser, JwtPayload } from "../common/decorators/current-user.decorator";
import {
  StorageService,
  StorageKeys,
  validateFile,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_MEDIA_TYPES,
  MAX_IMAGE_SIZE,
  MAX_MEDIA_SIZE,
} from "@excelrx/storage";
import { db } from "@excelrx/database";
import { productImages, blogPosts, doctors, pharmacists } from "@excelrx/database";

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
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_MEDIA_SIZE } }))
  @Roles("SuperAdmin", "Admin")
  async uploadGenericMedia(
    @UploadedFile() file: MulterFile,
    @Body() body: { folder?: string; altText?: string },
    @CurrentUser() user: JwtPayload,
  ) {
    if (!file) throw new BadRequestException("No file provided");

    const validation = validateFile({
      buffer: file.buffer,
      mimeType: file.mimetype,
      size: file.size,
      isMedia: true,
    });

    if (!validation.valid) {
      throw new BadRequestException(validation.error || "Invalid file");
    }

    const allowedFolders = ["products", "blogs", "team", "media", "videos", "uploads"];
    const targetFolder = allowedFolders.includes(body.folder || "") ? body.folder! : "media";

    const { url, key } = await this.storageService.uploadPublicFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      targetFolder,
    );

    return {
      url,
      key,
      mimeType: file.mimetype,
      size: file.size,
      originalname: file.originalname,
    };
  }

  @Delete("media")
  @Roles("SuperAdmin", "Admin")
  async deleteMediaByKey(
    @Query("key") queryKey?: string,
    @Body("key") bodyKey?: string,
  ) {
    const key = queryKey || bodyKey;
    if (!key) throw new BadRequestException("Object key is required");

    await this.storageService.deleteFile(key);
    return { success: true, key };
  }

  @Post("product/:productId/image")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_IMAGE_SIZE } }))
  @Roles("SuperAdmin", "Admin")
  async uploadProductImage(
    @UploadedFile() file: MulterFile,
    @Param("productId") productId: string,
    @Body() body: { altText?: string; orderIndex?: string },
    @CurrentUser() user: JwtPayload,
  ) {
    if (!file) throw new BadRequestException("No file provided");
    if (!productId) throw new BadRequestException("Product ID is required");

    const validation = validateFile({
      buffer: file.buffer,
      mimeType: file.mimetype,
      size: file.size,
      isMedia: false,
    });

    if (!validation.valid) {
      throw new BadRequestException(validation.error || "Invalid image");
    }

    const { url, key } = await this.storageService.uploadPublicFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      "products",
    );

    const [image] = await db
      .insert(productImages)
      .values({
        productId,
        url: key, // Store canonical relative S3 key in DB
        altText: body.altText || null,
        orderIndex: parseInt(body.orderIndex || "0", 10),
      })
      .returning();

    if (!image) throw new BadRequestException("Failed to save product image");

    return {
      id: image.id,
      url,
      key,
      altText: image.altText,
      orderIndex: image.orderIndex,
    };
  }

  @Post("blog/:postId/image")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_IMAGE_SIZE } }))
  @Roles("SuperAdmin", "Admin")
  async uploadBlogImage(
    @UploadedFile() file: MulterFile,
    @Param("postId") postId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!file) throw new BadRequestException("No file provided");
    if (!postId) throw new BadRequestException("Post ID is required");

    const validation = validateFile({
      buffer: file.buffer,
      mimeType: file.mimetype,
      size: file.size,
      isMedia: false,
    });

    if (!validation.valid) {
      throw new BadRequestException(validation.error || "Invalid image");
    }

    const [post] = await db
      .select()
      .from(blogPosts)
      .where(eq(blogPosts.id, postId))
      .limit(1);

    if (!post) throw new NotFoundException("Blog post not found");

    const { url, key } = await this.storageService.uploadPublicFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      "blogs/images",
    );

    // Update blog post metadata with cover image reference
    let meta: Record<string, unknown> = {};
    if (post.metadata) {
      try {
        meta = JSON.parse(post.metadata);
      } catch (_e) {
        meta = { raw: post.metadata };
      }
    }
    meta.coverImageKey = key;
    meta.coverImageUrl = url;

    await db
      .update(blogPosts)
      .set({
        metadata: JSON.stringify(meta),
        updatedAt: new Date(),
      })
      .where(eq(blogPosts.id, postId));

    return {
      id: post.id,
      url,
      key,
      coverImageUrl: url,
    };
  }

  @Post("team/:memberId/photo")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_IMAGE_SIZE } }))
  @Roles("SuperAdmin", "Admin")
  async uploadTeamPhoto(
    @UploadedFile() file: MulterFile,
    @Param("memberId") memberId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!file) throw new BadRequestException("No file provided");
    if (!memberId) throw new BadRequestException("Member ID is required");

    const validation = validateFile({
      buffer: file.buffer,
      mimeType: file.mimetype,
      size: file.size,
      isMedia: false,
    });

    if (!validation.valid) {
      throw new BadRequestException(validation.error || "Invalid image");
    }

    // Check if doctor or pharmacist
    const [doctor] = await db
      .select()
      .from(doctors)
      .where(or(eq(doctors.id, memberId), eq(doctors.userId, memberId)))
      .limit(1);

    const [pharmacist] = await db
      .select()
      .from(pharmacists)
      .where(or(eq(pharmacists.id, memberId), eq(pharmacists.userId, memberId)))
      .limit(1);

    if (!doctor && !pharmacist) {
      throw new NotFoundException("Clinical team member not found");
    }

    const { url, key } = await this.storageService.uploadPublicFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      "team",
    );

    if (doctor) {
      await db
        .update(doctors)
        .set({ portraitImageKey: key, updatedAt: new Date() })
        .where(eq(doctors.id, doctor.id));
    }

    if (pharmacist) {
      await db
        .update(pharmacists)
        .set({ portraitImageKey: key, updatedAt: new Date() })
        .where(eq(pharmacists.id, pharmacist.id));
    }

    return {
      memberId,
      url,
      key,
      role: doctor ? "Doctor" : "Pharmacist",
    };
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
