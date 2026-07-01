import {
  BookOpen,
  Compass,
  Dumbbell,
  FileText,
  GraduationCap,
  LayoutDashboard,
  type LucideIcon,
  MoreHorizontal,
  RefreshCw,
  Route,
  Search,
  Shield,
  Tag,
  Timer,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import type { NavIconKey } from './nav-config';

/**
 * Icon registry — maps a serializable NavItem.iconKey to its Lucide component.
 * Lucide icons are FUNCTIONS, so they cannot cross the server→client boundary as
 * props; they are kept out of nav-config and resolved here, used only inside
 * client components (e.g. BottomNav).
 */
export const NAV_ICONS: Record<NavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  path: Route,
  courses: BookOpen,
  practice: Dumbbell,
  exam: Timer,
  review: RefreshCw,
  tutor: GraduationCap,
  pricing: Tag,
  blog: FileText,
  account: User,
  method: Compass,
  admin: Shield,
  search: Search,
  bench: Wrench,
  community: Users,
  more: MoreHorizontal,
};
