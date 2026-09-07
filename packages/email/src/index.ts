/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

export const EMAIL_PACKAGE = "@excelrx/email" as const;

export * from "./types/email.types";
export * from "./utils/escape-html";
export * from "./components/EmailLayout";
export * from "./components/EmailButton";

export * from "./templates/verification";
export * from "./templates/duplicate-registration";
export * from "./templates/password-reset";
export * from "./templates/new-device";
export * from "./templates/account-lockout";
export * from "./templates/order-confirmation";
export * from "./templates/waitlist-verification";