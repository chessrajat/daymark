import { db } from "./db";

export type QuoteImage = { id: string; name: string };
export type ActiveQuote = QuoteImage & { remaining_ms: number };

export async function activeQuote(): Promise<ActiveQuote | null> {
  const client = await (await db()).connect();
  try {
    await client.query("BEGIN");
    // Serialize requests at the expiry boundary so they all see the same next image.
    const { rows: [rotation] } = await client.query<{ position: string | null }>(
      "SELECT position FROM quote_rotation WHERE singleton FOR UPDATE",
    );
    let { rows: [active] } = await client.query<ActiveQuote>(
      `SELECT image.id, image.name,
         CEIL(EXTRACT(EPOCH FROM (rotation.expires_at - clock_timestamp())) * 1000)::integer AS remaining_ms
       FROM quote_rotation rotation JOIN quote_images image USING (position)
       WHERE rotation.singleton AND rotation.expires_at > clock_timestamp()`,
    );
    if (!active) {
      const { rows: [next] } = await client.query<QuoteImage & { position: string }>(
        `SELECT id, name, position FROM quote_images
         ORDER BY (position <= $1::bigint), position LIMIT 1`,
        [rotation.position],
      );
      if (next) {
        await client.query(
          "UPDATE quote_rotation SET position=$1, expires_at=clock_timestamp() + interval '1 hour' WHERE singleton",
          [next.position],
        );
        active = { id: next.id, name: next.name, remaining_ms: 3_600_000 };
      }
    }
    await client.query("COMMIT");
    return active ?? null;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
