import { useLocation } from "wouter";
import { LogOut, LogOutIcon, ChevronDown, User } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";

interface UserMenuProps {
  /** Background colour of the avatar circle */
  avatarColor?: string;
}

export function UserMenu({ avatarColor = "bg-blue-600" }: UserMenuProps) {
  const { user, logout, logoutAll } = useAuth();
  const [, setLocation] = useLocation();

  if (!user) return null;

  const initials = `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() || "?";
  const fullName = `${user.firstName} ${user.lastName}`.trim();

  async function handleLogout() {
    await logout();
    setLocation("/login");
  }

  async function handleLogoutAll() {
    await logoutAll();
    setLocation("/login");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-1.5 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
          <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0", avatarColor)}>
            {initials}
          </div>
          <ChevronDown className="w-3 h-3 text-gray-400" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold text-foreground truncate">{fullName}</p>
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            {user.systemRole === "superadmin" && (
              <span className="text-[10px] mt-0.5 w-fit px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 font-semibold">
                Superadmin
              </span>
            )}
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={handleLogout}
          className="gap-2 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={handleLogoutAll}
          className="gap-2 cursor-pointer text-destructive focus:text-destructive"
        >
          <LogOutIcon className="w-3.5 h-3.5" />
          Sign out all devices
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
