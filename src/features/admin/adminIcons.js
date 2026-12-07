/**
 * Lightweight tree-shaken Lucide SVG icon factory for the Enterprise Admin Panel.
 * Uses pure DOM creation (lucide createElement) with no inline scripts or unsafe HTML strings.
 */
import {
  Archive,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileQuestion,
  FileText,
  Filter,
  FolderTree,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Unlock,
  UploadCloud,
  UserCheck,
  Users,
  X,
  Copy,
  createElement,
} from 'lucide';

const ICON_MAP = {
  archive: Archive,
  analytics: BarChart3,
  bell: Bell,
  book: BookOpen,
  check: CheckCircle2,
  chevronRight: ChevronRight,
  tests: ClipboardList,
  download: Download,
  external: ExternalLink,
  eye: Eye,
  questions: FileQuestion,
  fileText: FileText,
  filter: Filter,
  taxonomy: FolderTree,
  layers: Layers,
  dashboard: LayoutDashboard,
  lock: Lock,
  logout: LogOut,
  announcements: Megaphone,
  menu: Menu,
  issues: MessageSquareWarning,
  sidebarClose: PanelLeftClose,
  sidebarOpen: PanelLeftOpen,
  edit: Pencil,
  plus: Plus,
  restore: RotateCcw,
  search: Search,
  settings: Settings,
  security: ShieldCheck,
  sparkles: Sparkles,
  alert: TriangleAlert,
  unlock: Unlock,
  upload: UploadCloud,
  review: UserCheck,
  users: Users,
  close: X,
  copy: Copy,
};

export function icon(name, size = 16, className = '') {
  const IconDef = ICON_MAP[name] || LayoutDashboard;
  const svg = createElement(IconDef, {
    width: size,
    height: size,
    'stroke-width': 1.85,
    'aria-hidden': 'true',
  });
  if (className) svg.classList.add(...className.split(/\s+/).filter(Boolean));
  return svg;
}

export function iconBtnLabel(iconName, text, size = 15) {
  const span = document.createElement('span');
  span.style.display = 'inline-flex';
  span.style.alignItems = 'center';
  span.style.gap = '6px';
  span.appendChild(icon(iconName, size));
  const label = document.createElement('span');
  label.textContent = text;
  span.appendChild(label);
  return span;
}
