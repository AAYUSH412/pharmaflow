import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().default("http://localhost:4000"),
});

const parsed = envSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
});

if (!parsed.success) {
  console.error("❌ Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;

/** Public demo deployment (NEXT_PUBLIC_DEMO_MODE=true): shows the demo banner and quick logins. */
export const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export const DEMO_PASSWORD = "Demo@12345";
export const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@pharmaflow.demo" },
  { role: "Sales", email: "sales@pharmaflow.demo" },
  { role: "Production", email: "production@pharmaflow.demo" },
  { role: "Accounts", email: "accounts@pharmaflow.demo" },
  { role: "Viewer", email: "viewer@pharmaflow.demo" },
] as const;
