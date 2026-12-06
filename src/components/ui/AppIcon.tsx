import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookMarked,
  BookOpen,
  Bookmark,
  Brain,
  Calendar,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock,
  Copy,
  Crown,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Flame,
  Heart,
  Home,
  Info,
  Languages,
  Library,
  Lock,
  LogOut,
  Menu,
  Minus,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Scale,
  ScrollText,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Unlock,
  User,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';

export const ICONS = {
  Home,
  BookOpen,
  BookMarked,
  Library,
  Search,
  Bookmark,
  Heart,
  Brain,
  Trophy,
  Award,
  Crown,
  Sparkles,
  Flame,
  Scale,
  ScrollText,
  User,
  Settings,
  Shield,
  Users,
  FileText,
  ChartNoAxesCombined,
  Bell,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Menu,
  X,
  Moon,
  Sun,
  Languages,
  Share2,
  Copy,
  Check,
  Clock,
  Calendar,
  Download,
  Edit3,
  Trash2,
  Plus,
  Minus,
  MoreHorizontal,
  Lock,
  Unlock,
  LogOut,
  Activity,
  Database,
  CircleHelp,
  Info,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
  Send,
} as const;

export type IconName = keyof typeof ICONS;

const SIZE_MAP = {
  xs: 14,
  sm: 16,
  md: 18,
  nav: 22,
  lg: 24,
  hero: 44,
} as const;

export interface AppIconProps {
  name: IconName;
  size?: keyof typeof SIZE_MAP | number;
  strokeWidth?: number;
  className?: string;
  label?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 'md',
  strokeWidth = 1.85,
  className = '',
  label,
}) => {
  const Component: LucideIcon = ICONS[name] || BookOpen;
  const px = typeof size === 'number' ? size : SIZE_MAP[size];
  return (
    <Component
      size={px}
      strokeWidth={strokeWidth}
      className={`shrink-0 ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
    />
  );
};
