import type { ReactNode } from "react";

interface Props {
  /** id of the Note this opens */
  note: string;
  children: ReactNode;
}

// Rendered to static HTML. A .astro component would add a space after the
// button, before the comma that follows it in a sentence.
export function NoteLink({ note, children }: Props) {
  return (
    <button
      type="button"
      className="note-link"
      aria-expanded={false}
      aria-controls={note}
    >
      {children}
    </button>
  );
}
