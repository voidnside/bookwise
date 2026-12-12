/** Base URLs of the other Bookwise apps (three separate domains in production). */
export const MARKETING_URL = process.env.MARKETING_APP_URL ?? 'http://localhost:3001';
export const CUSTOMER_URL = process.env.CUSTOMER_APP_URL ?? 'http://localhost:3002';
