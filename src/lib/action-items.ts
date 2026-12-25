import { z } from "zod";

// Shapes and limits shared by the browser, the server actions and Gemini.

export const PRIORITIES = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const STATUSES = ["todo", "in_progress", "done"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<Status, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export const MAX_NOTES_LENGTH = 100_000;

export const isoDate = z.iso.date("Choose a valid date.");

const attendeeName = z.string().trim().min(1, "Every attendee needs a name.").max(120);

export const extractInput = z.object({
  meetingDate: isoDate,
  attendees: z.array(attendeeName).max(100),
  notes: z
    .string()
    .trim()
    .min(1, "Add some meeting notes first.")
    .max(MAX_NOTES_LENGTH, "These notes are too long. The limit is 100,000 characters."),
});
export type ExtractInput = z.infer<typeof extractInput>;

/** A draft from the AI. Null means the notes did not say: "needs input". */
export type DraftItem = {
  title: string;
  owner: string | null;
  dueDate: string | null;
  priority: Priority | null;
  /** The sentence it came from, copied exactly from the notes. */
  quote: string | null;
};

export const MAX_QUOTE_LENGTH = 1000;

export const saveMeetingInput = z
  .object({
    /** Set when adding notes to a meeting that already exists. */
    meetingId: z.uuid().optional(),
    title: z.string().trim().min(1, "Give the meeting a title.").max(200),
    meetingDate: isoDate,
    notes: z.string().max(MAX_NOTES_LENGTH),
    attendees: z
      .array(
        z.object({
          /** Set for people already saved with the meeting. */
          id: z.uuid().optional(),
          name: attendeeName,
          email: z.union([z.literal(""), z.email("Check the attendee email addresses.")]),
        }),
      )
      .min(1, "Add at least one attendee.")
      .max(100),
    items: z
      .array(
        z.object({
          title: z.string().trim().min(1, "Every action item needs a description.").max(500),
          ownerIndex: z.number().int().min(0, "Every action item needs an owner."),
          dueDate: z.iso.date("Every action item needs a due date."),
          priority: z.enum(PRIORITIES, "Every action item needs a priority."),
          quote: z.string().max(MAX_QUOTE_LENGTH).nullable(),
        }),
      )
      .max(200),
  })
  .refine((m) => m.items.every((i) => i.ownerIndex < m.attendees.length), {
    message: "Every action item needs an owner from the attendee list.",
  })
  .refine((m) => m.items.every((i) => m.attendees[i.ownerIndex]?.email), {
    message: "Every action item owner needs an email address, so reminders can reach them.",
  });
export type SaveMeetingInput = z.infer<typeof saveMeetingInput>;
