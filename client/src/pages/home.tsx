import { useState } from "react";
import { Brain, User, Presentation } from "lucide-react";
import RoleSwitcher from "@/components/role-switcher";
import TeacherInterface from "@/components/teacher-interface";
import StudentInterface from "@/components/student-interface";

export default function Home() {
  const [currentRole, setCurrentRole] = useState<"teacher" | "student">("teacher");

  return (
    <div className="min-h-screen bg-background-color">
      {/* Header */}
      <header className="surface shadow-sm border-b border-gray-200" data-testid="header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Brain className="text-primary text-2xl" data-testid="logo-icon" />
                <h1 className="text-2xl font-bold text-gray-900" data-testid="app-title">EduAI</h1>
              </div>
            </div>
            
            {/* Role Switcher */}
            <div className="flex items-center space-x-4">
              <RoleSwitcher currentRole={currentRole} onRoleChange={setCurrentRole} />
              
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                  <User className="text-white text-sm" data-testid="user-avatar" />
                </div>
                <span className="text-sm font-medium text-gray-700" data-testid="user-name">
                  Dr. Sarah Johnson
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentRole === "teacher" ? <TeacherInterface /> : <StudentInterface />}
      </div>
    </div>
  );
}
