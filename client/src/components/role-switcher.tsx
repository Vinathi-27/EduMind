import { Presentation, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RoleSwitcherProps {
  currentRole: "teacher" | "student";
  onRoleChange: (role: "teacher" | "student") => void;
}

export default function RoleSwitcher({ currentRole, onRoleChange }: RoleSwitcherProps) {
  return (
    <div className="bg-gray-100 p-1 rounded-lg flex" data-testid="role-switcher">
      <Button
        variant={currentRole === "teacher" ? "default" : "ghost"}
        size="sm"
        onClick={() => onRoleChange("teacher")}
        className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
          currentRole === "teacher" 
            ? "bg-primary text-white hover:bg-primary/90" 
            : "text-gray-700 hover:text-gray-900 hover:bg-gray-200"
        }`}
        data-testid="button-teacher-mode"
      >
        <Presentation className="mr-2 h-4 w-4" />
        Teacher
      </Button>
      <Button
        variant={currentRole === "student" ? "default" : "ghost"}
        size="sm"
        onClick={() => onRoleChange("student")}
        className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
          currentRole === "student" 
            ? "bg-primary text-white hover:bg-primary/90" 
            : "text-gray-700 hover:text-gray-900 hover:bg-gray-200"
        }`}
        data-testid="button-student-mode"
      >
        <GraduationCap className="mr-2 h-4 w-4" />
        Student
      </Button>
    </div>
  );
}