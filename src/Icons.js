// Thin outline icons (Lucide, ISC licence). One place to change any icon in the app.
import React from 'react';
// Imported one by one so the app only bundles these ~30 icons, not the whole library.
import BookOpen from 'lucide-react-native/icons/book-open';
import Gauge from 'lucide-react-native/icons/gauge';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Sun from 'lucide-react-native/icons/sun';
import Moon from 'lucide-react-native/icons/moon';
import BellRing from 'lucide-react-native/icons/bell-ring';
import Bell from 'lucide-react-native/icons/bell';
import BellOff from 'lucide-react-native/icons/bell-off';
import FileUp from 'lucide-react-native/icons/file-up';
import Clock from 'lucide-react-native/icons/clock';
import Sunrise from 'lucide-react-native/icons/sunrise';
import AlarmClock from 'lucide-react-native/icons/alarm-clock';
import Target from 'lucide-react-native/icons/target';
import Leaf from 'lucide-react-native/icons/leaf';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import CheckCheck from 'lucide-react-native/icons/check-check';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import Flame from 'lucide-react-native/icons/flame';
import CalendarCheck from 'lucide-react-native/icons/calendar-check';
import Trophy from 'lucide-react-native/icons/trophy';
import Hourglass from 'lucide-react-native/icons/hourglass';
import ListChecks from 'lucide-react-native/icons/list-checks';
import Layers from 'lucide-react-native/icons/layers';
import Check from 'lucide-react-native/icons/check';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import Zap from 'lucide-react-native/icons/zap';
import Star from 'lucide-react-native/icons/star';
import Copy from 'lucide-react-native/icons/copy';
import Share from 'lucide-react-native/icons/share-2';
import Pencil from 'lucide-react-native/icons/pencil';
import Circle from 'lucide-react-native/icons/circle';

const MAP = {
  logo: BookOpen, progress: Gauge, plan: CalendarDays, auto: Smartphone, light: Sun, dark: Moon,
  reminders: BellRing, bell: Bell, bellOff: BellOff, upload: FileUp, time: Clock, morning: Sunrise,
  headsUp: AlarmClock, exam: GraduationCap, dayDone: CheckCheck, ok: CircleCheck, warn: TriangleAlert,
  streak: Flame, today: CalendarCheck, trophy: Trophy, behind: Hourglass, list: ListChecks, layers: Layers,
  check: Check, error: CircleAlert, subjects: BookOpen, calendar: CalendarDays, go: Zap,
  copy: Copy, share: Share, score: Pencil,
  slot0: Sunrise, slot1: Target, slot2: Leaf, slot3: Star, slot4: Zap, slot5: Circle,
};

export function Icon({ name, size = 20, color = '#000', strokeWidth = 1.6, style = undefined }) {
  const C = MAP[name] || Circle;
  return <C size={size} color={color} strokeWidth={strokeWidth} style={style} />;
}

// Icon for a task type (Warm-up, Main block, Easy finish, …) by its column order.
export const slotIconName = i => `slot${i % 6}`;

// Icon for a scheduled notification.
export const eventIconName = e => (e.id?.endsWith('-brief') ? 'morning' : e.id?.endsWith('-pre') ? 'headsUp'
  : e.title?.startsWith('EXAM') ? 'exam' : e.slot != null ? slotIconName(e.slot) : 'bell');
