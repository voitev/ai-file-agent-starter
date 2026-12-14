# Task: Implement a Reusable PDF Reader Tool for DeepAgent

## Goal

Implement a reusable `read_pdf` tool for the existing TypeScript DeepAgent application.

The tool must extract information from both text-based and scanned PDF documents.

Use Unpdf for PDF parsing, page inspection, and rendering scanned pages as images. Use a Vision-capable model to extract information from scanned pages.

The final output must provide a unified, structured representation of the PDF content, preserving page numbers and extraction methods.

## Architecture Requirements

1. Follow the existing project architecture and coding conventions.
2. Use native DeepAgent tool capabilities.
3. Keep PDF processing logic separate from agent orchestration.
4. Reuse the existing file storage abstraction.
5. Do not introduce a new storage implementation.
6. Reuse the existing AI provider integration if suitable.
7. Use TypeScript and Zod for validation.
8. Keep all implementation modular and reusable.

## Implementation Plan

### Phase 1: Project Analysis

- Inspect the project structure and existing tools.
- Identify how files are uploaded, stored, and retrieved.
- Identify how AI models and Vision-capable models are configured.
- Identify the existing tool registration mechanism.
- Prepare a short implementation plan before changing code.

### Phase 2: Basic PDF Extraction

- Install and integrate Unpdf.
- Implement PDF loading through the existing storage layer.
- Extract text using `extractText`.
- Retrieve the total number of pages.
- Preserve page numbers.
- Implement basic error handling.

### Phase 3: Scanned Page Detection

- Integrate `inspectPages`.
- Detect pages with little or no extractable text.
- Identify scanned pages using available inspection metadata.
- Support mixed PDFs containing both text and scanned pages.
- Keep page classification logic separate from extraction logic.

### Phase 4: Image Rendering and Vision

- Render scanned pages using `renderPageAsImage`.
- Use a suitable Canvas adapter for the Node.js environment.
- Convert rendered pages into a format supported by the existing Vision integration.
- Analyze scanned pages using a Vision-capable model.
- Process pages in controlled batches.
- Handle Vision API errors independently for each page.

### Phase 5: Unified Output

Return a structured result containing:

- Original file name.
- Total page count.
- Extracted content for each page.
- Original page numbers.
- Extraction method (`text` or `vision`).
- Page processing status.
- Processing summary.
- Errors when applicable.

### Phase 6: DeepAgent Integration

- Register `read_pdf` as a reusable DeepAgent tool.
- Define and validate its input schema using Zod.
- Ensure the agent can invoke the tool using a file ID.
- Ensure the tool returns structured information that the agent can use in subsequent reasoning.

### Phase 7: Testing

Test the following scenarios:

1. Standard text-based PDF.
2. Fully scanned PDF.
3. Mixed PDF with text and scanned pages.
4. PDF with empty pages.
5. Corrupted or unsupported PDF.
6. Large PDF.
7. Vision API failure.
8. Storage access failure.

## Technical Constraints

- TypeScript only.
- Use Unpdf for PDF processing.
- Use an existing Vision-capable AI integration where possible.
- Do not introduce an OCR engine in the initial implementation.
- Do not couple PDF processing to the frontend.
- Do not duplicate existing file storage functionality.
- Do not modify unrelated application functionality.
- Keep temporary image data isolated and clean it up after processing.
- Apply sensible file size, page count, image resolution, and concurrency limits.

## Definition of Done

The implementation is complete when:

- The tool is registered and callable by DeepAgent.
- Text-based PDFs are processed successfully.
- Scanned pages are detected and rendered.
- Vision successfully extracts content from scanned pages.
- Mixed PDFs are supported.
- The output preserves page numbers and extraction methods.
- Individual page failures do not interrupt the entire document.
- Tests cover the main processing scenarios.
- Existing project functionality remains unchanged.

## Working Instructions

1. Analyze the existing codebase before implementation.
2. Verify Unpdf APIs against its current documentation and installed version.
3. Verify compatibility with the existing Node.js runtime.
4. Do not assume that Python examples apply to TypeScript.
5. Implement incrementally.
6. Run relevant tests and type checks after each phase.
7. Report architectural decisions and trade-offs.
8. Do not introduce unnecessary dependencies or abstractions.

Start with Phase 1. Present the implementation plan and wait for approval before making code changes.