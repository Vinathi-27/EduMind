import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  HelpCircle, 
  Upload, 
  ClipboardCheck, 
  Wand2, 
  Search, 
  Play, 
  Copy, 
  Download, 
  Share,
  CloudUpload,
  X,
  FileText,
  FileImage
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import useFileUpload from "@/hooks/use-file-upload";

interface AIResponse {
  answer: string;
  subject?: string;
  gradeLevel?: string;
  keyPoints?: string[];
  followUpQuestions?: string[];
  conversationId?: string;
}

export default function TeacherInterface() {
  const [question, setQuestion] = useState("");
  const [subject, setSubject] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [answerType, setAnswerType] = useState("objective");
  const [aiResponse, setAiResponse] = useState<AIResponse | null>(null);
  const [showResponse, setShowResponse] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [uploadedDocumentIds, setUploadedDocumentIds] = useState<string[]>([]);
  const [webUrl, setWebUrl] = useState("");
  const [isProcessingWeb, setIsProcessingWeb] = useState(false);
  const [latestWebDocument, setLatestWebDocument] = useState<null | {
    id: string;
    originalName: string;
    size: string;
    extractedText: string;
    url: string;
    wordCount: number;
  }>(null);
  // Evaluation state
  const [questionPaperId, setQuestionPaperId] = useState<string>("");
  const [answerKeyId, setAnswerKeyId] = useState<string>("");
  const [evaluationResult, setEvaluationResult] = useState<any>(null);
  const [showEvaluation, setShowEvaluation] = useState(false);
  const [isUploadingQP, setIsUploadingQP] = useState(false);
  const [isUploadingAK, setIsUploadingAK] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Fetch uploaded documents for selection in evaluation
  const documentsQuery = useQuery({
    queryKey: ["documents"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/documents");
      return res.json() as Promise<Array<{ id: string; originalName: string; size: string }>>;
    }
  });
  
  const { 
    files, 
    isDragging, 
    handleFileSelect, 
    handleDragEnter, 
    handleDragLeave, 
    handleDragOver, 
    handleDrop, 
    removeFile,
    uploadFiles,
    isUploading 
  } = useFileUpload();

  // Generate AI answer mutation
  const generateAnswerMutation = useMutation({
    mutationFn: async () => {
      if (!question.trim()) {
        throw new Error("Please enter a question");
      }
      
      const response = await apiRequest("POST", "/api/ask", {
        question: question.trim(),
        subject,
        gradeLevel,
        documentIds: uploadedDocumentIds,
      });
      
      return response.json() as Promise<AIResponse>;
    },
    onSuccess: (data) => {
      console.log("Raw AI response data:", data);
      console.log("Data type:", typeof data);
      
      // Handle both string and object responses
      let parsedData = data;
      if (typeof data === 'string') {
        try {
          parsedData = JSON.parse(data);
        } catch (error) {
          console.error("Failed to parse AI response:", error);
          // If parsing fails, create a simple response object
          parsedData = {
            answer: data,
            subject: subject,
            gradeLevel: gradeLevel,
            keyPoints: [],
            followUpQuestions: []
          };
        }
      }
      
      // Check if the answer field contains JSON wrapped in markdown
      if (parsedData.answer && typeof parsedData.answer === 'string' && parsedData.answer.includes('```json')) {
        try {
          // Extract JSON from markdown code blocks
          let cleanAnswer = parsedData.answer.trim();
          if (cleanAnswer.startsWith('```json')) {
            cleanAnswer = cleanAnswer.replace(/^```json\n/, '').replace(/\n```$/, '');
          } else if (cleanAnswer.startsWith('```')) {
            cleanAnswer = cleanAnswer.replace(/^```\n/, '').replace(/\n```$/, '');
          }
          
          const extractedData = JSON.parse(cleanAnswer);
          parsedData = {
            answer: extractedData.answer,
            subject: extractedData.subject || parsedData.subject,
            gradeLevel: extractedData.gradeLevel || parsedData.gradeLevel,
            keyPoints: extractedData.keyPoints || [],
            followUpQuestions: extractedData.followUpQuestions || []
          };
        } catch (error) {
          console.error("Failed to extract JSON from answer:", error);
        }
      }
      
      console.log("Final parsed AI response:", parsedData);
      setAiResponse(parsedData);
      setShowResponse(true);
      toast({
        title: "Success",
        description: uploadedDocumentIds.length > 0 
          ? "AI answer generated using your uploaded documents!" 
          : "AI answer generated successfully!",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate answer",
        variant: "destructive",
      });
    },
  });

  // Analyze documents mutation
  const analyzeDocumentsMutation = useMutation({
    mutationFn: async (documentIds: string[]) => {
      const response = await apiRequest("POST", "/api/analyze", {
        documentIds,
        analysisType: "summary",
      });
      return response.json();
    },
    onSuccess: (data) => {
      setAnalysisResult(data);
      setShowAnalysis(true);
      toast({
        title: "Analysis Complete",
        description: "Documents analyzed successfully!",
      });
      console.log("Analysis result:", data);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to analyze documents",
        variant: "destructive",
      });
    },
  });

  // Evaluate answers mutation
  const evaluateMutation = useMutation({
    mutationFn: async () => {
      if (!questionPaperId || !answerKeyId || !answerType) {
        throw new Error("Please select question paper, answer key, and answer type");
      }
      const response = await apiRequest("POST", "/api/evaluate", {
        questionPaperId,
        answerKeyId,
        answerType,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setEvaluationResult(data);
      setShowEvaluation(true);
      toast({ title: "Evaluation Complete", description: "Evaluation generated successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to start evaluation", variant: "destructive" });
    }
  });

  // Inline upload for evaluation section
  const uploadSingleDocument = async (file: File) => {
    const name = file.name?.toLowerCase() || "";
    const isPdf = name.endsWith(".pdf");
    const isDocx = name.endsWith(".docx");
    if (!(isPdf || isDocx)) {
      toast({ title: "Invalid File", description: "Only PDF and DOCX are allowed.", variant: "destructive" });
      throw new Error("Invalid file type");
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "File Too Large", description: "Max size is 10MB.", variant: "destructive" });
      throw new Error("File too large");
    }
    const formData = new FormData();
    formData.append("documents", file);
    const res = await fetch(`${window.location.origin}/api/upload`, { method: "POST", body: formData });
    if (!res.ok) {
      let message = "Upload failed";
      try { const data = await res.json(); message = data.message || message; } catch {}
      throw new Error(message);
    }
    const result = await res.json();
    return (result.documents && result.documents[0]) || null;
  };

  const handleUploadQP = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsUploadingQP(true);
    try {
      const uploaded = await uploadSingleDocument(file);
      if (uploaded?.id) {
        setQuestionPaperId(uploaded.id);
        toast({ title: "Uploaded", description: `Question paper: ${uploaded.originalName}` });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to upload question paper", variant: "destructive" });
    } finally {
      setIsUploadingQP(false);
    }
  };

  const handleUploadAK = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsUploadingAK(true);
    try {
      const uploaded = await uploadSingleDocument(file);
      if (uploaded?.id) {
        setAnswerKeyId(uploaded.id);
        toast({ title: "Uploaded", description: `Answer key: ${uploaded.originalName}` });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to upload answer key", variant: "destructive" });
    } finally {
      setIsUploadingAK(false);
    }
  };

  const handleUploadAndAnalyze = async () => {
    try {
      const uploadedDocs = await uploadFiles();
      if (uploadedDocs.length > 0) {
        // Check if any documents have errors
        const documentsWithErrors = uploadedDocs.filter(doc => doc.error);
        const validDocuments = uploadedDocs.filter(doc => !doc.error);
        
        if (documentsWithErrors.length > 0) {
          toast({
            title: "Upload Warning",
            description: `${documentsWithErrors.length} document(s) failed to process. Only analyzing ${validDocuments.length} valid document(s).`,
            variant: "destructive",
          });
        }
        
        if (validDocuments.length > 0) {
          const documentIds = validDocuments.map(doc => doc.id);
          
          // Store document IDs for Q&A use
          setUploadedDocumentIds(documentIds);
          
          analyzeDocumentsMutation.mutate(documentIds);
        } else {
          toast({
            title: "No Valid Documents",
            description: "No documents could be processed for analysis. Please check your file format.",
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to upload and analyze documents",
        variant: "destructive",
      });
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied",
        description: "Answer copied to clipboard!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleWebLinkProcess = async () => {
    if (!webUrl.trim()) {
      toast({
        title: "Error",
        description: "Please enter a valid URL",
        variant: "destructive",
      });
      return;
    }

    setIsProcessingWeb(true);
    try {
      const response = await apiRequest("POST", "/api/process-web-link", {
        url: webUrl.trim(),
      });
      
      const result = await response.json();
      
      if (result.document) {
        // Add the web document to uploaded documents
        setUploadedDocumentIds(prev => [...prev, result.document.id]);
        setLatestWebDocument(result.document);
        
        toast({
          title: "Success",
          description: `Web content extracted: ${result.document.originalName}`,
        });
        
        setWebUrl(""); // Clear the input
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to process web link",
        variant: "destructive",
      });
    } finally {
      setIsProcessingWeb(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="gradient-primary rounded-xl p-8 text-white" data-testid="teacher-welcome">
        <h2 className="text-3xl font-bold mb-2" data-testid="text-welcome-title">Welcome back, Teacher!</h2>
        <p className="text-blue-100 text-lg" data-testid="text-welcome-description">
          Create questions, upload materials, and evaluate student work with AI assistance.
        </p>
      </div>

      {/* Main Actions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Question Generation Section */}
        <Card className="surface shadow-sm border border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <HelpCircle className="text-primary text-lg" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900" data-testid="text-question-generation-title">
                Generate Questions & Answers
              </h3>
            </div>
            
            <div className="space-y-4">
              <div>
                <Label className="block text-sm font-medium text-gray-700 mb-2">
                  Enter your question or topic
                </Label>
                <Textarea 
                  className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary resize-none" 
                  rows={4} 
                  placeholder="Type your question here... (e.g., Explain photosynthesis for grade 8 students)"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  data-testid="textarea-question-input"
                />
              </div>
              
              <div className="flex items-center space-x-4">
                <Select value={gradeLevel} onValueChange={setGradeLevel}>
                  <SelectTrigger className="flex-1" data-testid="select-grade-level">
                    <SelectValue placeholder="Grade Level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="elementary">Elementary (K-5)</SelectItem>
                    <SelectItem value="middle">Middle School (6-8)</SelectItem>
                    <SelectItem value="high">High School (9-12)</SelectItem>
                    <SelectItem value="college">College</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger className="flex-1" data-testid="select-subject">
                    <SelectValue placeholder="Subject" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mathematics">Mathematics</SelectItem>
                    <SelectItem value="science">Science</SelectItem>
                    <SelectItem value="english">English</SelectItem>
                    <SelectItem value="history">History</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <Button 
                className="w-full bg-primary text-white py-3 px-6 rounded-lg font-medium hover:bg-primary/90 transition-colors duration-200 flex items-center justify-center space-x-2" 
                onClick={() => generateAnswerMutation.mutate()}
                disabled={generateAnswerMutation.isPending}
                data-testid="button-generate-answer"
              >
                <Wand2 className="h-4 w-4" />
                <span>{generateAnswerMutation.isPending ? "Generating..." : "Generate AI Answer"}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Document Upload Section */}
        <Card className="surface shadow-sm border border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                <Upload className="text-secondary text-lg" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900" data-testid="text-document-upload-title">
                Upload & Analyze Documents
              </h3>
            </div>
            
            <div className="space-y-4">
              {/* File Upload Area */}
              <div 
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors duration-200 ${
                  isDragging ? "border-primary bg-primary/5" : "border-gray-300 hover:border-primary"
                }`}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => document.getElementById('file-upload')?.click()}
                data-testid="file-upload-area"
              >
                <CloudUpload className="text-4xl text-gray-400 mb-4 mx-auto" />
                <p className="text-gray-600 mb-2">
                  Drag and drop your files here, or <span className="text-primary font-medium">browse</span>
                </p>
                <p className="text-sm text-gray-500">Supports PDF, DOCX files up to 10MB</p>
                <input 
                  id="file-upload"
                  type="file" 
                  className="hidden" 
                  accept=".pdf,.docx" 
                  multiple
                  onChange={handleFileSelect}
                  data-testid="input-file-upload"
                />
              </div>
              
              {/* Uploaded Files Preview */}
              {files.length > 0 && (
                <div className="space-y-2">
                  {files.map((file, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg" data-testid={`file-preview-${index}`}>
                      {file.type === "application/pdf" ? (
                        <FileText className="text-red-500" />
                      ) : (
                        <FileImage className="text-blue-500" />
                      )}
                      <span className="flex-1 text-sm text-gray-700">{file.name}</span>
                      <span className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(1)}MB</span>
                      <X 
                        className="text-gray-400 cursor-pointer hover:text-red-500 h-4 w-4" 
                        onClick={() => removeFile(index)}
                        data-testid={`button-remove-file-${index}`}
                      />
                    </div>
                  ))}
                </div>
              )}
              
              {/* Upload Status */}
              {isUploading && (
                <div className="text-center py-2">
                  <div className="text-sm text-blue-600">Processing documents...</div>
                </div>
              )}
              
              <Button 
                className="w-full bg-secondary text-white py-3 px-6 rounded-lg font-medium hover:bg-secondary/90 transition-colors duration-200 flex items-center justify-center space-x-2" 
                onClick={handleUploadAndAnalyze}
                disabled={files.length === 0 || isUploading || analyzeDocumentsMutation.isPending}
                data-testid="button-analyze-documents"
              >
                <Search className="h-4 w-4" />
                <span>
                  {isUploading || analyzeDocumentsMutation.isPending ? "Analyzing..." : "Analyze Documents"}
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Web Link Processing */}
        <Card className="surface shadow-sm border border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 bg-green-500/10 rounded-lg flex items-center justify-center">
                <Upload className="text-green-600 text-lg" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Add Web Content</h3>
            </div>
            
            <div className="space-y-4">
              <div>
                <input
                  type="url"
                  placeholder="Enter article or website URL..."
                  value={webUrl}
                  onChange={(e) => setWebUrl(e.target.value)}
                  className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>
              
              <Button 
                className="w-full bg-green-600 text-white py-3 px-6 rounded-lg font-medium hover:bg-green-700 transition-colors duration-200 flex items-center justify-center space-x-2"
                onClick={handleWebLinkProcess}
                disabled={!webUrl.trim() || isProcessingWeb}
              >
                <Upload className="h-4 w-4" />
                <span>{isProcessingWeb ? "Processing..." : "Extract Web Content"}</span>
              </Button>
              
              {isProcessingWeb && (
                <div className="text-center py-2">
                  <div className="text-sm text-green-600">Extracting content from web page...</div>
                </div>
              )}

              {/* Web Content Preview */}
              {latestWebDocument && (
                <div className="mt-2 p-4 border border-green-200 rounded-lg bg-green-50">
                  <div className="flex items-center mb-2">
                    <Upload className="text-green-600 mr-2" />
                    <span className="font-semibold text-green-900">{latestWebDocument.originalName}</span>
                  </div>
                  <div className="text-xs text-gray-500 mb-2">
                    {latestWebDocument.url && (
                      <a href={latestWebDocument.url} target="_blank" rel="noopener noreferrer" className="underline">
                        Source
                      </a>
                    )}
                    {latestWebDocument.wordCount && (
                      <span className="ml-2">{latestWebDocument.wordCount} words</span>
                    )}
                  </div>
                  <div className="text-sm text-gray-800 whitespace-pre-line" style={{ maxHeight: 300, overflowY: 'auto' }}>
                    {latestWebDocument.extractedText.slice(0, 1200)}
                    {latestWebDocument.extractedText.length > 1200 ? "..." : ""}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Start Evaluation */}
        <Card className="surface shadow-sm border border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 bg-purple-500/10 rounded-lg flex items-center justify-center">
                <ClipboardCheck className="text-purple-600 text-lg" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Start Evaluation</h3>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">Question Paper</Label>
                  <Select value={questionPaperId} onValueChange={setQuestionPaperId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={documentsQuery.isLoading ? "Loading..." : "Select question paper"} />
                    </SelectTrigger>
                    <SelectContent>
                      {(documentsQuery.data || []).map((doc) => (
                        <SelectItem key={doc.id} value={doc.id}>{doc.originalName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="file"
                      accept=".pdf,.docx"
                      id="upload-qpaper"
                      className="hidden"
                      onChange={handleUploadQP}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById("upload-qpaper")?.click()}
                      disabled={isUploadingQP}
                    >
                      {isUploadingQP ? "Uploading..." : "Upload Question Paper"}
                    </Button>
                  </div>
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">Answer Key</Label>
                  <Select value={answerKeyId} onValueChange={setAnswerKeyId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={documentsQuery.isLoading ? "Loading..." : "Select answer key"} />
                    </SelectTrigger>
                    <SelectContent>
                      {(documentsQuery.data || []).map((doc) => (
                        <SelectItem key={doc.id} value={doc.id}>{doc.originalName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="file"
                      accept=".pdf,.docx"
                      id="upload-anskey"
                      className="hidden"
                      onChange={handleUploadAK}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById("upload-anskey")?.click()}
                      disabled={isUploadingAK}
                    >
                      {isUploadingAK ? "Uploading..." : "Upload Answer Key"}
                    </Button>
                  </div>
                </div>
              </div>

              <div>
                <Label className="block text-sm font-medium text-gray-700 mb-2">Answer Type</Label>
                <RadioGroup value={answerType} onValueChange={setAnswerType} className="flex space-x-4">
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem id="answer-type-objective" value="objective" />
                    <Label htmlFor="answer-type-objective">Objective (MCQ/True-False)</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem id="answer-type-subjective" value="subjective" />
                    <Label htmlFor="answer-type-subjective">Subjective (Short/Long)</Label>
                  </div>
                </RadioGroup>
              </div>

              <Button 
                className="w-full bg-purple-600 text-white py-3 px-6 rounded-lg font-medium hover:bg-purple-700 transition-colors duration-200 flex items-center justify-center space-x-2"
                onClick={() => evaluateMutation.mutate()}
                disabled={evaluateMutation.isPending || !questionPaperId || !answerKeyId}
                data-testid="button-start-evaluation"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>{evaluateMutation.isPending ? "Evaluating..." : "Start Evaluation"}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Response Display */}
      {showResponse && aiResponse && (
        <Card className="surface shadow-sm border border-gray-200" data-testid="ai-response-section">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                  <Wand2 className="text-white text-sm" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900" data-testid="text-ai-response-title">AI Generated Answer</h3>
              </div>
              <div className="flex items-center space-x-2">
                {aiResponse.subject && (
                  <span className="px-3 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                    {aiResponse.subject}
                  </span>
                )}
                {aiResponse.gradeLevel && (
                  <span className="px-3 py-1 bg-purple-100 text-purple-800 text-xs font-medium rounded-full">
                    {aiResponse.gradeLevel}
                  </span>
                )}
              </div>
            </div>
            
            <div className="bg-white rounded-lg p-6 space-y-4 border border-gray-200">
              <div className="prose prose-gray max-w-none">
                <div className="text-gray-800 leading-relaxed text-base" data-testid="text-ai-answer">
                  {aiResponse.answer.split('\n').map((paragraph, index) => (
                    <p key={index} className="mb-4 last:mb-0">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
              
              {aiResponse.keyPoints && aiResponse.keyPoints.length > 0 && (
                <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                    Key Points
                  </h4>
                  <ul className="space-y-2">
                    {aiResponse.keyPoints.map((point, index) => (
                      <li key={index} className="text-sm text-blue-800 flex items-start" data-testid={`key-point-${index}`}>
                        <span className="text-blue-500 mr-2 mt-1">•</span>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {aiResponse.followUpQuestions && aiResponse.followUpQuestions.length > 0 && (
                <div className="mt-6 p-4 bg-green-50 rounded-lg border border-green-200">
                  <h4 className="font-semibold text-green-900 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                    Follow-up Questions
                  </h4>
                  <ul className="space-y-2">
                    {aiResponse.followUpQuestions.map((question, index) => (
                      <li key={index} className="text-sm text-green-800 flex items-start" data-testid={`followup-${index}`}>
                        <span className="text-green-500 mr-2 mt-1">•</span>
                        {question}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            
            <div className="flex items-center space-x-4 mt-4">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => copyToClipboard(aiResponse.answer)}
                className="flex items-center space-x-2"
                data-testid="button-copy-answer"
              >
                <Copy className="h-4 w-4" />
                <span>Copy Answer</span>
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                className="flex items-center space-x-2"
                data-testid="button-download-answer"
              >
                <Download className="h-4 w-4" />
                <span>Download</span>
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                className="flex items-center space-x-2"
                data-testid="button-share-answer"
              >
                <Share className="h-4 w-4" />
                <span>Share</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Document Analysis Results Display */}
      {showAnalysis && analysisResult && (
        <Card className="surface shadow-sm border border-gray-200" data-testid="analysis-result-section">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                <Search className="text-white text-sm" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900" data-testid="text-analysis-title">Document Analysis Results</h3>
            </div>
            
            <div className="space-y-6">
              {/* Summary */}
              {analysisResult.summary && (
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <h4 className="font-semibold text-blue-900 mb-2 flex items-center">
                    <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                    Summary
                  </h4>
                  <p className="text-blue-800 text-sm leading-relaxed">{analysisResult.summary}</p>
                </div>
              )}
              
              {/* Main Topics */}
              {analysisResult.mainTopics && analysisResult.mainTopics.length > 0 && (
                <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                  <h4 className="font-semibold text-purple-900 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-purple-500 rounded-full mr-2"></span>
                    Main Topics
                  </h4>
                  <ul className="space-y-2">
                    {analysisResult.mainTopics.map((topic: string, index: number) => (
                      <li key={index} className="text-sm text-purple-800 flex items-start">
                        <span className="text-purple-500 mr-2 mt-1">•</span>
                        {topic}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {/* Key Terms */}
              {analysisResult.keyTerms && analysisResult.keyTerms.length > 0 && (
                <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                  <h4 className="font-semibold text-orange-900 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-orange-500 rounded-full mr-2"></span>
                    Key Terms
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {analysisResult.keyTerms.map((term: string, index: number) => (
                      <span key={index} className="px-3 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full">
                        {term}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Questions */}
              {analysisResult.questions && analysisResult.questions.length > 0 && (
                <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                  <h4 className="font-semibold text-green-900 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                    Generated Questions
                  </h4>
                  <ul className="space-y-3">
                    {analysisResult.questions.map((question: any, index: number) => (
                      <li key={index} className="text-sm text-green-800">
                        <div className="font-medium mb-1">{question.question}</div>
                        <div className="flex items-center space-x-2 text-xs text-green-600">
                          <span className="px-2 py-1 bg-green-100 rounded">Type: {question.type}</span>
                          <span className="px-2 py-1 bg-green-100 rounded">Difficulty: {question.difficulty}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            
            <div className="flex items-center space-x-4 mt-6">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => copyToClipboard(JSON.stringify(analysisResult, null, 2))}
                className="flex items-center space-x-2"
                data-testid="button-copy-analysis"
              >
                <Copy className="h-4 w-4" />
                <span>Copy Analysis</span>
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setShowAnalysis(false)}
                className="flex items-center space-x-2"
                data-testid="button-close-analysis"
              >
                <X className="h-4 w-4" />
                <span>Close</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Evaluation Results Display */}
      {showEvaluation && evaluationResult && (
        <Card className="surface shadow-sm border border-gray-200" data-testid="evaluation-result-section">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center">
                <ClipboardCheck className="text-white text-sm" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Evaluation Results</h3>
            </div>

            <div className="space-y-6">
              {evaluationResult.totalPoints !== undefined && (
                <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                  <h4 className="font-semibold text-purple-900 mb-2">Total Points</h4>
                  <p className="text-purple-800 text-sm">{evaluationResult.totalPoints}</p>
                </div>
              )}

              {evaluationResult.gradingRubric && (
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <h4 className="font-semibold text-blue-900 mb-2">Grading Rubric</h4>
                  <p className="text-blue-800 text-sm whitespace-pre-line">{evaluationResult.gradingRubric}</p>
                </div>
              )}

              {evaluationResult.evaluationCriteria && Array.isArray(evaluationResult.evaluationCriteria) && (
                <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                  <h4 className="font-semibold text-green-900 mb-3">Evaluation Criteria</h4>
                  <ul className="space-y-3">
                    {evaluationResult.evaluationCriteria.map((crit: any, index: number) => (
                      <li key={index} className="text-sm text-green-800">
                        <div className="font-medium mb-1">Question {crit.questionNumber}: {crit.criteria}</div>
                        <div className="text-xs text-green-700">Points: {crit.points}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex items-center space-x-4 mt-6">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => copyToClipboard(JSON.stringify(evaluationResult, null, 2))}
                className="flex items-center space-x-2"
                data-testid="button-copy-evaluation"
              >
                <Copy className="h-4 w-4" />
                <span>Copy Evaluation</span>
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setShowEvaluation(false)}
                className="flex items-center space-x-2"
                data-testid="button-close-evaluation"
              >
                <X className="h-4 w-4" />
                <span>Close</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}