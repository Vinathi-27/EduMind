import fs from "fs";
import path from "path";
import { promisify } from "util";

// For PDF processing - using pdf-parse
async function extractPdfText(filePath: string): Promise<string> {
  try {
    // Use explicit path to avoid accidental CLI/test entrypoints
    const { default: pdfParse } = await import("pdf-parse/lib/pdf-parse.js");
    if (!fs.existsSync(filePath)) {
      throw new Error(`Uploaded file not found at path: ${filePath}`);
    }
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
  } catch (error) {
    console.error("PDF extraction error:", error);
    throw new Error("Failed to extract text from PDF");
  }
}

// For Word document processing - using mammoth
async function extractWordText(filePath: string): Promise<string> {
  try {
    // Dynamic import for mammoth
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  } catch (error) {
    console.error("Word extraction error:", error);
    throw new Error("Failed to extract text from Word document");
  }
}

export async function extractTextFromDocument(
  filePath: string,
  mimeType: string,
  originalName?: string
): Promise<string> {
  try {
    if (mimeType === "application/pdf") {
      return await extractPdfText(filePath);
    } else if (
      mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      return await extractWordText(filePath);
    }

    // Fallback: detect by extension whenever MIME is unrecognized
    if (originalName) {
      const ext = path.extname(originalName).toLowerCase();
      if (ext === ".pdf") {
        return await extractPdfText(filePath);
      }
      if (ext === ".docx") {
        return await extractWordText(filePath);
      }
    }

    throw new Error(`Unsupported file type: ${mimeType}${originalName ? ` (${originalName})` : ""}`);
  } catch (error) {
    console.error("Document processing error:", error);
    throw error;
  }
}

export function validateFileType(mimeType: string, originalName?: string): boolean {
  const allowedTypes = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];

  if (allowedTypes.includes(mimeType)) return true;

  // Accept any MIME if the filename has a supported extension
  if (originalName) {
    const ext = path.extname(originalName).toLowerCase();
    return ext === ".pdf" || ext === ".docx";
  }

  return false;
}

export function validateFileSize(size: number, maxSizeInMB: number = 10): boolean {
  const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
  return size <= maxSizeInBytes;
}
