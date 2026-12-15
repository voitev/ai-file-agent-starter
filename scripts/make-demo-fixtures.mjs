// Generates the small demo fixtures used by docs/demo-scenarios.md.
//
// The binary files are intentionally NOT committed: run this script, point the
// demo at the output directory, and delete it afterwards.
//
//   node scripts/make-demo-fixtures.mjs [output-dir]
//
// Default output: <repo>/demo-fixtures (git-ignored). No network access and no
// extra dependencies: the PNG uses apps/agent's sharp, everything else is
// built with Node built-ins (the DOCX is written as a ZIP by hand because
// PowerShell's Compress-Archive stores entry names with backslashes, which
// makes the package unreadable for OOXML consumers).

import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const repoRoot = path.resolve(fileURLToPath(import.meta.url), "../..");
const outDir = path.resolve(
  process.argv[2] ?? path.join(repoRoot, "demo-fixtures")
);
const sharp = createRequire(
  path.join(repoRoot, "apps", "agent", "package.json")
)("sharp");

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

// ---------------------------------------------------------------- image ----
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500">
  <rect width="100%" height="100%" fill="#f2f5f8"/>
  <rect x="40" y="60" width="820" height="380" fill="#ffffff" stroke="#215a8a" stroke-width="4"/>
  <text x="80" y="160" font-family="Arial" font-size="54" fill="#1b3550">INVOICE DEMO</text>
  <text x="80" y="240" font-family="Arial" font-size="36" fill="#1b3550">Order marker: HERON-58</text>
  <text x="80" y="300" font-family="Arial" font-size="36" fill="#1b3550">Total: 1,284.50 EUR</text>
  <text x="80" y="360" font-family="Arial" font-size="30" fill="#55708a">Paid on 2026-12-01</text>
</svg>`;
const pngPath = path.join(outDir, "invoice.png");
await sharp(Buffer.from(svg)).png().toFile(pngPath);

// ------------------------------------------------------------------ PDF ----
// Three text pages plus an unreferenced padding stream: the file is larger
// than the 5 MB page-selection threshold while staying cheap to parse.
const pages = [
  ["ALPHA-11", "The first quarter shipped 1,284 parcels to the northern region."],
  ["BRAVO-27", "The second quarter opened two depots and hired twelve drivers."],
  ["CHARLIE-63", "The third quarter reduced average delivery time by nine hours."],
];

function buildPdf() {
  const objects = [];
  const add = (body) => objects.push(body);
  const catalogId = 1;
  const pagesId = 2;
  const fontId = 3;
  objects.push("", "", ""); // catalog, pages, font placeholders
  const pageIds = [];
  for (const [marker, sentence] of pages) {
    const stream = `BT /F1 18 Tf 72 720 Td (${marker}) Tj 0 -36 Td (${sentence}) Tj ET`;
    add(
      `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`
    );
    const contentId = objects.length;
    add(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] ` +
        `/Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`
    );
    pageIds.push(objects.length);
  }
  const padding = "A".repeat(6 * 1024 * 1024);
  add(`<< /Length ${padding.length} >>\nstream\n${padding}\nendstream`);
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] =
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] ` +
    `/Count ${pageIds.length} >>`;
  objects[fontId - 1] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";

  let out = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(out));
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = Buffer.byteLength(out);
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out +=
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

await writeFile(path.join(outDir, "quarterly-report.pdf"), buildPdf());

// ----------------------------------------------------------------- DOCX ----
const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Quarterly Operations Report</w:t></w:r></w:p>
    <w:p><w:r><w:t>Reference token: ZEBRA-731. The warehouse processed 1,284 parcels and hired 12 drivers.</w:t></w:r></w:p>
    <w:tbl>
      <w:tblPr/>
      <w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>
      <w:tr><w:tc><w:p><w:r><w:t>Region</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Revenue</w:t></w:r></w:p></w:tc></w:tr>
      <w:tr><w:tc><w:p><w:r><w:t>North</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>418,000</w:t></w:r></w:p></w:tc></w:tr>
      <w:tr><w:tc><w:p><w:r><w:t>South</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>392,500</w:t></w:r></w:p></w:tc></w:tr>
    </w:tbl>
    <w:p><w:r><w:t>End of document. Prepared by the logistics team.</w:t></w:r></w:p>
  </w:body>
</w:document>`;

function makeZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of files) {
    const nameBuf = Buffer.from(name, "utf8");
    const raw = Buffer.from(text, "utf8");
    const deflated = deflateRawSync(raw);
    const useDeflate = deflated.length < raw.length;
    const body = useDeflate ? deflated : raw;
    const checksum = crc32(raw) >>> 0;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(useDeflate ? 8 : 0, 8); // method
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0x0800, 8); // flags
    central.writeUInt16LE(useDeflate ? 8 : 0, 10); // method
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);

    locals.push(Buffer.concat([local, nameBuf, body]));
    centrals.push(Buffer.concat([central, nameBuf]));
    offset += 30 + nameBuf.length + body.length;
  }
  const centralDir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralDir, end]);
}

await writeFile(
  path.join(outDir, "quarterly-report.docx"),
  makeZip([
    ["[Content_Types].xml", contentTypes],
    ["_rels/.rels", rels],
    ["word/document.xml", documentXml],
  ])
);

// ----------------------------------------------------------------- audio ----
// Speech is synthesized by the platform: SAPI on Windows, `say` on macOS,
// `espeak` on Linux. If none is available, record a voice note in the browser
// instead (the chat UI records audio).
const wavPath = path.join(outDir, "voice-message.wav");
const phrase =
  "Hello. This is a test of the voice transcription. The quarterly report is ready. The quick brown fox jumps over the lazy dog.";
try {
  if (process.platform === "win32") {
    // 16 kHz mono 16-bit: a small ASR model mangles 22.05 kHz output from the
    // Windows voice, while 16 kHz transcribes cleanly.
    const script = path.join(outDir, "speech.ps1");
    await writeFile(
      script,
      [
        "Add-Type -AssemblyName System.Speech",
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
        "$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)",
        `$s.SetOutputToWaveFile('${wavPath}', $fmt)`,
        "$s.Rate = -1", // slower speech: the small ASR model keeps English otherwise
        `$s.Speak('${phrase}')`,
        "$s.Dispose()",
      ].join("\n")
    );
    execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script]);
    await rm(script, { force: true });
  } else if (process.platform === "darwin") {
    const aiff = path.join(outDir, "voice-message.aiff");
    execFileSync("say", ["-o", aiff, phrase]);
    execFileSync("afconvert", ["-f", "WAVE", "-d", "LEI16@16000", aiff, wavPath]);
    await rm(aiff, { force: true });
  } else {
    execFileSync("espeak", ["-w", wavPath, phrase]);
  }
} catch {
  console.warn(
    "Could not synthesize speech on this machine; record a voice note in the browser instead."
  );
}

// ----------------------------------------------------------------- text ----
await writeFile(
  path.join(outDir, "notes.md"),
  `# Release notes

Marker token: KOALA-19.

## Changes

- Attachments are validated by magic bytes.
- DOCX files are read with the fetch_docx tool.
- Long text is truncated with an explicit marker.
`
);
const filler =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ".repeat(500);
await writeFile(
  path.join(outDir, "long-notes.md"),
  `# Long document

First marker: FALCON-05.

${filler}

Last marker: TIGER-99.
`
);
await writeFile(
  path.join(outDir, "data.csv"),
  `region,parcels,revenue
North,512,418000
South,470,392500
East,302,201400
`
);
await writeFile(
  path.join(outDir, "data.json"),
  JSON.stringify(
    {
      invoice: "INV-2043",
      marker: "OTTER-77",
      lines: [
        { item: "Parcel handling", amount: 1284.5 },
        { item: "Depot storage", amount: 320 },
      ],
    },
    null,
    2
  )
);

// Negative fixture: a bitmap (an unsupported image format) renamed to .txt.
// The upload must be rejected. Note that a renamed *supported* format is
// accepted under its real type, because detection uses magic bytes.
const bmpHeader = Buffer.alloc(54);
bmpHeader.write("BM", 0, "ascii");
bmpHeader.writeUInt32LE(54 + 16, 2); // file size
bmpHeader.writeUInt32LE(54, 10); // pixel data offset
bmpHeader.writeUInt32LE(40, 14); // DIB header size
bmpHeader.writeInt32LE(2, 18); // width
bmpHeader.writeInt32LE(2, 22); // height
bmpHeader.writeUInt16LE(1, 26); // planes
bmpHeader.writeUInt16LE(24, 28); // bits per pixel
bmpHeader.writeUInt32LE(16, 34); // pixel data size
await writeFile(
  path.join(outDir, "fake-notes.txt"),
  Buffer.concat([bmpHeader, Buffer.alloc(16)])
);

console.log(`Demo fixtures written to ${outDir}`);
