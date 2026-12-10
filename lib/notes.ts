import { db } from "./db";
import type { Note } from "./note-content";

export async function readNotes(id?: string) {
  const result = await (await db()).query<Omit<Note, "updated_at"> & { updated_at: Date }>(
    `SELECT n.*,
       COALESCE((SELECT json_agg(json_build_object(
         'id', a.id, 'name', a.name, 'size', octet_length(a.content)
       ) ORDER BY a.created_at, a.id)
       FROM note_attachments a WHERE a.note_id=n.id), '[]'::json) AS attachments
     FROM notes n WHERE ($1::uuid IS NULL OR n.id=$1) ORDER BY n.updated_at DESC`,
    [id ?? null],
  );
  return result.rows.map((note) => ({
    ...note,
    updated_at: note.updated_at.toISOString(),
  }));
}
