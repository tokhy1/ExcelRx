import { Controller, Post, Get, Body, Query, HttpCode, HttpStatus, Req } from "@nestjs/common";
import { Public } from "../common/decorators/public.decorator";
import { WaitlistService } from "./waitlist.service";
import { z } from "zod";
import { Request } from "express";

const waitlistSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
});

@Controller("waitlist")
export class WaitlistController {
  constructor(private readonly waitlistService: WaitlistService) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  async joinWaitlist(@Body() body: any, @Req() req: Request) {
    const result = waitlistSchema.safeParse(body);
    if (!result.success) {
      return {     
        success: false,
        error: result.error.issues[0]?.message ?? "Invalid request.",
      };
    }
    
    // Attempt to get IP address
    const ipAddress = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";
    
    try {
      await this.waitlistService.addEmail(result.data.email, ipAddress);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Failed to join waitlist." };
    }
  }

  @Public()
  @Get("verify")
  @HttpCode(HttpStatus.OK)
  async confirmEmail(@Query("email") email: string, @Query("token") token: string) {
     if (!email || !token) {
        return { success: false, message: "Invalid verification link." };
     }
     
     try {
       await this.waitlistService.confirmEmail(email, token);
       return { success: true, message: "Email verified successfully." };
     } catch (err: any) {
       return { success: false, message: err.message || "Verification failed." };
     }
  }
}
