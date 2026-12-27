export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { seedIfEmpty } = await import("./db/seed");
    await seedIfEmpty().catch((e) => console.error("[seed] skipped:", e instanceof Error ? e.message : e));
  }
}
