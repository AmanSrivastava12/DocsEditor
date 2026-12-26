import mammoth from "mammoth";
import { marked } from "marked";
import { AppError } from "./errors";
import { IMPORT_EXTENSIONS, MAX_IMPORT_BYTES } from "./import-config";

function decodeText(bytes: Buffer): string {
  // Windows editors often save UTF-16 or Windows-1252 rather than UTF-8.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  if (bytes.includes(0)) throw new AppError(400, "That file does not contain readable text.");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function textToHtml(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Converts an uploaded file to HTML. The caller stores it, which also sanitizes it. */
export async function convertFile(name: string, bytes: Buffer): Promise<{ title: string; content: string }> {
  const dot = name.lastIndexOf(".");
  const extension = dot === -1 ? "" : name.slice(dot).toLowerCase();
  if (!IMPORT_EXTENSIONS.includes(extension)) {
    throw new AppError(415, `Unsupported file type. Use ${IMPORT_EXTENSIONS.join(", ")}.`);
  }
  if (bytes.length > MAX_IMPORT_BYTES) throw new AppError(413, "That file is larger than 2 MB.");
  if (bytes.length === 0) throw new AppError(400, "That file is empty.");

  const title = name.slice(0, dot);
  if (extension === ".docx") {
    try {
      // Mammoth ignores underline unless it is mapped explicitly.
      const { value } = await mammoth.convertToHtml({ buffer: bytes }, { styleMap: ["u => u"] });
      return { title, content: value };
    } catch {
      throw new AppError(400, "That .docx file could not be read. It may be damaged or password-protected.");
    }
  }
  const text = decodeText(bytes);
  return { title, content: extension === ".md" ? await marked.parse(text) : textToHtml(text) };
}
