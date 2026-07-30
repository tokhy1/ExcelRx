import { Controller, Post, Get, Body, Query, HttpCode, HttpStatus, Req, Res } from "@nestjs/common";
import { Public } from "../common/decorators/public.decorator";
import { WaitlistService } from "./waitlist.service";
import { z } from "zod";
import { Request, Response } from "express";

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

  // Next.js frontend or a simple API redirect can call this
  @Public()
  @Get("verify")
  async confirmEmail(@Query("email") email: string, @Query("token") token: string, @Res() res: Response) {
     if (!email || !token) {
        return res.status(400).send("Invalid verification link.");
     }
     
     try {
       await this.waitlistService.confirmEmail(email, token);
       // Redirect to frontend success page or just return text
       const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
       return res.redirect(`${frontendUrl}?verified=true`);
     } catch (err: any) {
       return res.status(400).send(err.message || "Verification failed.");
     }
  }
}
