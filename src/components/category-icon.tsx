import {
  AudioLines,
  BarChart3,
  Briefcase,
  Code2,
  Headphones,
  ImageIcon,
  Megaphone,
  MessageSquare,
  Palette,
  PenLine,
  Search,
  Sparkles,
  Video,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  chat: MessageSquare,
  image: ImageIcon,
  video: Video,
  audio: AudioLines,
  writing: PenLine,
  code: Code2,
  productivity: Briefcase,
  research: Search,
  design: Palette,
  marketing: Megaphone,
  data: BarChart3,
  support: Headphones,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = CATEGORY_ICONS[name] ?? Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}
