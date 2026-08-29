export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface VerificationEmailProps {
  firstName?: string | null;
  verifyUrl: string;
}

export interface DuplicateRegistrationEmailProps {
  firstName?: string | null;
  loginUrl: string;
  forgotUrl: string;
}

export interface PasswordResetEmailProps {
  firstName?: string | null;
  resetUrl: string;
}

export interface NewDeviceEmailProps {
  firstName?: string | null;
}

export interface AccountLockoutEmailProps {
  firstName?: string | null;
}

export interface OrderConfirmationEmailProps {
  firstName?: string | null;
  orderNumber: string;
  total: string;
  orderUrl: string;
}

export interface WaitlistVerificationEmailProps {
  verifyUrl: string;
}
