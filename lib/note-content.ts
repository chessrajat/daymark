export type Note = {
  id: string;
  title: string;
  body: string;
  is_question: boolean;
  updated_at: string;
  attachments: { id: string; name: string; size: number }[];
};

export function safeNoteLink(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
