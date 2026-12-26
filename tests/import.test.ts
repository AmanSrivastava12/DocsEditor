import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { cleanContent } from "@/lib/content";
import { convertFile } from "@/lib/import";

async function convert(name: string, data: string | Buffer) {
  const { title, content } = await convertFile(name, Buffer.from(data));
  return { title, content: cleanContent(content) };
}

async function docx(body: string) {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    "word/document.xml",
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

describe("importing files", () => {
  it("converts Markdown structure and drops embedded scripts", async () => {
    const { title, content } = await convert(
      "Team notes.md",
      "# Hi\n\nSome **bold** text\n\n1. one\n2. two\n\n<script>alert(1)</script>",
    );
    expect(title).toBe("Team notes");
    expect(content).toContain("<h1>Hi</h1>");
    expect(content).toContain("<strong>bold</strong>");
    expect(content).toMatch(/<ol>\s*<li>one<\/li>/);
    expect(content).not.toContain("alert");
  });

  it("keeps headings, bold, underline and table text from Word", async () => {
    const file = await docx(
      `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Plan</w:t></w:r></w:p>` +
        `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Bold</w:t></w:r><w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>Under</w:t></w:r></w:p>` +
        `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Cell</w:t></w:r></w:p></w:tc></w:tr></w:tbl>`,
    );
    const { content } = await convert("plan.DOCX", file);
    expect(content).toContain("<h1>Plan</h1>");
    expect(content).toContain("<strong>Bold</strong>");
    expect(content).toContain("<u>Under</u>");
    expect(content).toContain("Cell");
  });

  it("treats .txt as literal text with paragraphs and line breaks", async () => {
    const { content } = await convert("a.txt", "one\r\ntwo\r\n\r\n<b>three</b>");
    expect(content).toBe("<p>one<br />two</p><p>&lt;b&gt;three&lt;/b&gt;</p>");
  });

  it("reads the encodings Windows editors produce", async () => {
    expect((await convert("a.txt", Buffer.from("\ufeffcafé", "utf16le"))).content).toBe("<p>café</p>");
    expect((await convert("a.txt", Buffer.from("café", "latin1"))).content).toBe("<p>café</p>");
  });

  it.each([
    ["photo.png", "x", 415],
    ["noextension", "x", 415],
    ["empty.txt", "", 400],
    ["binary.txt", Buffer.from([1, 0, 2]), 400],
    ["fake.docx", "not a zip", 400],
    ["huge.txt", Buffer.alloc(2 * 1024 * 1024 + 1, 97), 413],
  ])("rejects %s", async (name, data, status) => {
    await expect(convert(name, data)).rejects.toMatchObject({ status });
  });
});
