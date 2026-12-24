import { z } from "zod";

// Shapes and limits shared by the browser, the server actions and Gemini.

export const PRIORITIES = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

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
};

export const saveMeetingInput = z
  .object({
    title: z.string().trim().min(1, "Give the meeting a title.").max(200),
    meetingDate: isoDate,
    notes: z.string().max(MAX_NOTES_LENGTH),
    attendees: z
      .array(
        z.object({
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
        }),
      )
      .max(200),
  })
  .refine((m) => m.items.every((i) => i.ownerIndex < m.attendees.length), {
    message: "Every action item needs an owner from the attendee list.",
  });
export type SaveMeetingInput = z.infer<typeof saveMeetingInput>;
