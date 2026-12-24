const MAX_FILE_BYTES = 5 * 1024 * 1024;

export const NOTES_FILE_TYPES = ".txt,.vtt,.srt,.docx";

/** Reads a notes or transcript file in the browser. The file is not uploaded. */
export async function readNotesFile(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error("That file is larger than 5 MB.");

  const extension = file.name.split(".").pop()?.toLowerCase();
  switch (extension) {
    case "txt":
      return (await file.text()).trim();
    case "vtt":
    case "srt":
      return cleanTranscript(await file.text());
    case "docx": {
      const { default: mammoth } = await import("mammoth");
      const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      return value.trim();
    }
    default:
      throw new Error("Use a .txt, .vtt, .srt or .docx file.");
  }
}

/** Removes cue numbers and timestamps, and keeps Teams <v Name> speaker labels. */
function cleanTranscript(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^WEBVTT/.test(line) && !/^\d+$/.test(line) && !line.includes("-->"))
    .map((line) => line.replace(/<v ([^>]+)>/g, "$1: ").replace(/<\/?[^>]+>/g, ""))
    .join("\n");
}
