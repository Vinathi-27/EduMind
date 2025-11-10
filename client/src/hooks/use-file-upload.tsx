import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface UploadedDocument {
  id: string;
  originalName: string;
  size: string;
  extractedText?: string;
  error?: string;
}

export default function useFileUpload() {
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();

  const validateFile = (file: File): boolean => {
    const allowedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ];
    
    const name = file.name?.toLowerCase() || "";
    const extAllowed = name.endsWith(".pdf") || name.endsWith(".docx");
    const typeAllowed = allowedTypes.includes(file.type);
    
    if (!(typeAllowed || extAllowed)) {
      toast({
        title: "Invalid File Type",
        description: "Only PDF and DOCX files are allowed. Please convert .doc to .docx.",
        variant: "destructive",
      });
      return false;
    }
    
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      toast({
        title: "File Too Large",
        description: `${file.name} is too large. Maximum size is 10MB.`,
        variant: "destructive",
      });
      return false;
    }
    
    return true;
  };

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);
    const validFiles = selectedFiles.filter(validateFile);
    
    setFiles(prev => [...prev, ...validFiles]);
    
    // Reset input value to allow selecting the same file again
    event.target.value = "";
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const droppedFiles = Array.from(e.dataTransfer.files);
    const validFiles = droppedFiles.filter(validateFile);
    
    setFiles(prev => [...prev, ...validFiles]);
  }, []);

  const removeFile = useCallback((index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const uploadFiles = async (): Promise<UploadedDocument[]> => {
    if (files.length === 0) {
      throw new Error("No files to upload");
    }

    setIsUploading(true);
    
    try {
      console.log("Uploading files:", files);
      const formData = new FormData();
      files.forEach((file) => {
        console.log("Adding file to FormData:", file.name, file.type, file.size);
        formData.append("documents", file);
      });

      const apiUrl = `${window.location.origin}/api/upload`;
      console.log("Sending request to /api/upload", apiUrl);
      const response = await fetch(apiUrl, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let message = "Upload failed";
        try {
          const errorData = await response.json();
          message = errorData.message || message;
        } catch {
          // ignore parse error
        }
        throw new Error(message);
      }

      const result = await response.json();
      setFiles([]); // Clear files after successful upload
      
      return result.documents;
    } catch (error) {
      console.error("Upload error:", error);
      throw error;
    } finally {
      setIsUploading(false);
    }
  };

  return {
    files,
    isDragging,
    isUploading,
    handleFileSelect,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    removeFile,
    uploadFiles,
  };
}
