import fs from "fs";
import path from "path";
import { promisify } from "util";

// For PDF processing - using pdf-parse
async function extractPdfText(filePath: string): Promise<string> {
  try {
    // Dynamic import for pdf-parse since it's a CommonJS module
    const pdfParse = await import("pdf-parse");
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse.default(dataBuffer);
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

export async function extractTextFromDocument(filePath: string, mimeType: string): Promise<string> {
  try {
    if (mimeType === "application/pdf") {
      return await extractPdfText(filePath);
    } else if (
      mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      mimeType === "application/msword"
    ) {
      return await extractWordText(filePath);
    } else {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }
  } catch (error) {
    console.error("Document processing error:", error);
    throw error;
  }
}

export function validateFileType(mimeType: string): boolean {
  const allowedTypes = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword"
  ];
  return allowedTypes.includes(mimeType);
}

export function validateFileSize(size: number, maxSizeInMB: number = 10): boolean {
  const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
  return size <= maxSizeInBytes;
}
