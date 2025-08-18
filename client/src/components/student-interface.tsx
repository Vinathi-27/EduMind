import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  HelpCircle, 
  Book, 
  Send, 
  Upload, 
  Bookmark, 
  Share, 
  ThumbsUp,
  Bot,
  User as UserIcon
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import useFileUpload from "@/hooks/use-file-upload";

interface Conversation {
  id: string;
  question: string;
  answer: string;
  subject?: string;
  gradeLevel?: string;
  createdAt: string;
}

interface AIResponse {
  answer: string;
  subject?: string;
  gradeLevel?: string;
  keyPoints?: string[];
  followUpQuestions?: string[];
  conversationId?: string;
}

export default function StudentInterface() {
  const [question, setQuestion] = useState("");
  const [subject, setSubject] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [currentConversation, setCurrentConversation] = useState<AIResponse | null>(null);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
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

  // Fetch recent conversations
  const { data: conversations = [] } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  // Ask question mutation
  const askQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!question.trim()) {
        throw new Error("Please enter a question");
      }
      
      const response = await apiRequest("POST", "/api/ask", {
        question: question.trim(),
        subject,
        gradeLevel: difficulty,
      });
      
      return response.json() as Promise<AIResponse>;
    },
    onSuccess: (data) => {
      setCurrentConversation(data);
      setQuestion("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      toast({
        title: "Success",
        description: "Your question has been answered!",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to get answer",
        variant: "destructive",
      });
    },
  });

  const handleNotesUpload = async () => {
    try {
      const uploadedDocs = await uploadFiles();
      if (uploadedDocs.length > 0) {
        toast({
          title: "Upload Complete",
          description: "Your notes have been uploaded successfully!",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to upload notes",
        variant: "destructive",
      });
    }
  };

  const handleFollowUpQuestion = (followUpQuestion: string) => {
    setQuestion(followUpQuestion);
  };

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="gradient-secondary rounded-xl p-8 text-white" data-testid="student-welcome">
        <h2 className="text-3xl font-bold mb-2" data-testid="text-welcome-title">Welcome, Student!</h2>
        <p className="text-green-100 text-lg" data-testid="text-welcome-description">
          Ask questions, upload your notes, and get instant AI-powered help with your studies.
        </p>
      </div>

      {/* Main Learning Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Question Input Section */}
        <div className="lg:col-span-2">
          <Card className="surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                  <HelpCircle className="text-secondary text-lg" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900" data-testid="text-ask-question-title">Ask a Question</h3>
              </div>
              
              <div className="space-y-4">
                <div>
                  <Textarea 
                    className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-secondary focus:border-secondary resize-none" 
                    rows={4} 
                    placeholder="What would you like to learn about? Be specific with your questions for better answers..."
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    data-testid="textarea-student-question"
                  />
                </div>
                
                <div className="flex items-center space-x-4">
                  <Select value={subject} onValueChange={setSubject}>
                    <SelectTrigger className="flex-1" data-testid="select-subject-area">
                      <SelectValue placeholder="Subject Area" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mathematics">Mathematics</SelectItem>
                      <SelectItem value="science">Science</SelectItem>
                      <SelectItem value="english">English</SelectItem>
                      <SelectItem value="history">History</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={difficulty} onValueChange={setDifficulty}>
                    <SelectTrigger className="flex-1" data-testid="select-difficulty">
                      <SelectValue placeholder="Difficulty Level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <Button 
                  className="w-full bg-secondary text-white py-3 px-6 rounded-lg font-medium hover:bg-secondary/90 transition-colors duration-200 flex items-center justify-center space-x-2" 
                  onClick={() => askQuestionMutation.mutate()}
                  disabled={askQuestionMutation.isPending}
                  data-testid="button-ask-ai"
                >
                  <Send className="h-4 w-4" />
                  <span>{askQuestionMutation.isPending ? "Asking..." : "Ask AI Assistant"}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions Sidebar */}
        <div className="space-y-6">
          {/* Study Notes Upload */}
          <Card className="surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Book className="text-blue-600 text-sm" />
                </div>
                <h4 className="font-semibold text-gray-900" data-testid="text-study-notes-title">Study Notes</h4>
              </div>
              
              <div 
                className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors duration-200 ${
                  isDragging ? "border-secondary bg-secondary/5" : "border-gray-300 hover:border-secondary"
                }`}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => document.getElementById('notes-upload')?.click()}
                data-testid="notes-upload-area"
              >
                <Upload className="text-2xl text-gray-400 mb-2 mx-auto" />
                <p className="text-xs text-gray-600">Upload notes (PDF/DOC)</p>
                <input 
                  id="notes-upload"
                  type="file" 
                  className="hidden" 
                  accept=".pdf,.doc,.docx" 
                  multiple
                  onChange={handleFileSelect}
                  data-testid="input-notes-upload"
                />
              </div>
              
              <Button 
                className="w-full mt-3 bg-blue-600 text-white py-2 px-4 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors duration-200"
                onClick={handleNotesUpload}
                disabled={files.length === 0 || isUploading}
                data-testid="button-analyze-notes"
              >
                {isUploading ? "Uploading..." : "Analyze Notes"}
              </Button>
            </CardContent>
          </Card>

          {/* Recent Questions */}
          <Card className="surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <h4 className="font-semibold text-gray-900 mb-4" data-testid="text-recent-questions">Recent Questions</h4>
              <div className="space-y-3">
                {conversations.slice(0, 3).map((conversation, index) => (
                  <div 
                    key={conversation.id} 
                    className="p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors duration-200"
                    onClick={() => setQuestion(conversation.question)}
                    data-testid={`recent-question-${index}`}
                  >
                    <p className="text-sm text-gray-700 line-clamp-2">{conversation.question}</p>
                    <span className="text-xs text-gray-500">
                      {new Date(conversation.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
                
                {conversations.length === 0 && (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-500" data-testid="text-no-questions">No recent questions</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* AI Response Section */}
      {currentConversation && (
        <Card className="surface shadow-sm border border-gray-200" data-testid="ai-conversation">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                <Bot className="text-white text-lg" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900" data-testid="text-ai-assistant-title">AI Learning Assistant</h3>
            </div>
            
            {/* Chat-like Interface */}
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {/* Student Question */}
              <div className="flex justify-end">
                <div className="bg-secondary text-white p-4 rounded-lg max-w-md" data-testid="student-question-bubble">
                  <p className="text-sm">{question}</p>
                </div>
              </div>
              
              {/* AI Response */}
              <div className="flex justify-start">
                <div className="bg-gray-100 p-4 rounded-lg max-w-2xl">
                  <div className="text-sm text-gray-800 whitespace-pre-wrap" data-testid="ai-response-text">
                    {currentConversation.answer}
                  </div>
                  
                  {currentConversation.keyPoints && currentConversation.keyPoints.length > 0 && (
                    <div className="mt-3 space-y-2 text-sm text-gray-800">
                      <h4 className="font-semibold">Key Points:</h4>
                      {currentConversation.keyPoints.map((point, index) => (
                        <div key={index} className="flex items-start space-x-2" data-testid={`key-point-${index}`}>
                          <span className="font-medium text-secondary">•</span>
                          <span>{point}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              
              {/* Follow-up Suggestions */}
              {currentConversation.followUpQuestions && currentConversation.followUpQuestions.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {currentConversation.followUpQuestions.map((followUp, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      onClick={() => handleFollowUpQuestion(followUp)}
                      className="text-xs bg-gray-100 text-gray-700 px-3 py-2 rounded-full hover:bg-gray-200 transition-colors duration-200"
                      data-testid={`followup-question-${index}`}
                    >
                      {followUp}
                    </Button>
                  ))}
                </div>
              )}
            </div>
            
            {/* Action Buttons */}
            <div className="flex items-center space-x-4 mt-6 pt-4 border-t border-gray-200">
              <Button 
                variant="ghost" 
                size="sm"
                className="flex items-center space-x-2 text-secondary hover:text-secondary/80"
                data-testid="button-save-answer"
              >
                <Bookmark className="h-4 w-4" />
                <span>Save Answer</span>
              </Button>
              <Button 
                variant="ghost" 
                size="sm"
                className="flex items-center space-x-2 text-secondary hover:text-secondary/80"
                data-testid="button-share-answer"
              >
                <Share className="h-4 w-4" />
                <span>Share</span>
              </Button>
              <Button 
                variant="ghost" 
                size="sm"
                className="flex items-center space-x-2 text-secondary hover:text-secondary/80"
                data-testid="button-helpful"
              >
                <ThumbsUp className="h-4 w-4" />
                <span>Helpful</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}