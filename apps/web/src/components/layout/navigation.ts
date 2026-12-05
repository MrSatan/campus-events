import { Role, type AuthUserDto } from '@campus-events/shared';
import {
  BookmarkCheck,
  CalendarDays,
  LayoutDashboard,
  LogIn,
  PlusCircle,
  ShieldCheck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';

export interface NavDestination {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

/**
 * Returns role-aware navigation destinations shared across mobile bottom nav and desktop RTL sidebar.
 */
export function getNavDestinations(user: AuthUserDto | null): NavDestination[] {
  const items: NavDestination[] = [
    {
      to: '/',
      label: 'رویدادها',
      icon: CalendarDays,
      end: true,
    },
  ];

  if (!user) {
    items.push(
      { to: '/login', label: 'ورود', icon: LogIn },
      { to: '/register', label: 'ثبت‌نام', icon: UserPlus },
    );
    return items;
  }

  if (user.role === Role.STUDENT) {
    items.push({
      to: '/my-events',
      label: 'رویدادهای من',
      icon: BookmarkCheck,
    });
  } else if (user.role === Role.ORGANIZER) {
    items.push(
      {
        to: '/organizer/events',
        label: 'رویدادهای من',
        icon: LayoutDashboard,
        end: true,
      },
      {
        to: '/organizer/events/new',
        label: 'ایجاد رویداد',
        icon: PlusCircle,
      },
    );
  } else if (user.role === Role.ADMIN) {
    items.push({
      to: '/admin/users',
      label: 'مدیریت کاربران',
      icon: ShieldCheck,
    });
  }

  return items;
}
