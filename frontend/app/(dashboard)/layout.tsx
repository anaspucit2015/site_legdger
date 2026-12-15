'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { getUser, clearAuth } from '@/lib/auth';
import { store } from '@/lib/store';
import { baseApi } from '@/lib/api/baseApi';
import { AuthGuard } from '@/components/auth-guard';
import { Logo } from '@/components/logo';
import {
  FileText, Trash2, ListChecks, MapPin, Users,
  PlusCircle, Wallet, LogOut, LayoutDashboard, ClipboardList, BarChart2,
  ChevronDown, LucideIcon, Scale, ReceiptText, CreditCard,
  HardHat, ClipboardCheck, PackageCheck,
} from 'lucide-react';

type NavChild = { label: string; href: string; icon: LucideIcon };
type NavLink  = { type: 'link';  label: string; href: string; icon: LucideIcon };
type NavGroup = { type: 'group'; label: string; href: string; icon: LucideIcon; children: NavChild[] };
type NavEntry = NavLink | NavGroup;

const navByRole: Record<string, NavEntry[]> = {
  admin: [
    { type: 'link',  label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    {
      type: 'group', label: 'Invoices', href: '/admin/invoices', icon: FileText,
      children: [
        { label: 'All Invoices',    href: '/admin/invoices',                 icon: FileText      },
        { label: 'Delete Requests', href: '/admin/invoices/delete-requests', icon: Trash2        },
        { label: 'My Invoices',     href: '/admin/my-invoices',              icon: ClipboardList },
        { label: 'Submit Invoice',  href: '/admin/invoices/new',             icon: PlusCircle    },
      ],
    },
    {
      type: 'group', label: 'Bills', href: '/admin/bills', icon: ReceiptText,
      children: [
        { label: 'All Bills',       href: '/admin/bills',                  icon: ReceiptText   },
        { label: 'Delete Requests', href: '/admin/bills/delete-requests',  icon: Trash2        },
        { label: 'My Bills',        href: '/admin/my-bills',               icon: ClipboardList },
        { label: 'Submit Bill',     href: '/admin/bills/new',              icon: PlusCircle    },
      ],
    },
    { type: 'link', label: 'Tasks',       href: '/admin/tasks',             icon: ListChecks },
    { type: 'link', label: 'Sites',       href: '/admin/sites',             icon: MapPin     },
    { type: 'link', label: 'Vendors',     href: '/admin/vendors',           icon: Users      },
    { type: 'link', label: 'Users',       href: '/admin/users',             icon: Users      },
    { type: 'link', label: 'Contractors', href: '/admin/contractors',       icon: HardHat    },
    { type: 'link', label: 'Site Assignments', href: '/admin/site-assignments', icon: MapPin },
    { type: 'link', label: 'Contractor Bills', href: '/admin/contractor-bills', icon: ReceiptText },
    { type: 'link', label: 'Contractor Payments', href: '/admin/contractor-payments', icon: Wallet },
    {
      type: 'group', label: 'Requests', href: '/admin/requests/work-done', icon: ClipboardCheck,
      children: [
        { label: 'Work Done', href: '/admin/requests/work-done', icon: ClipboardCheck },
        { label: 'Demand',    href: '/admin/requests/demand',    icon: FileText        },
        { label: 'GRN',       href: '/admin/requests/grn',        icon: PackageCheck    },
      ],
    },
    {
      type: 'group', label: 'Balance', href: '/admin/balance', icon: Scale,
      children: [
        { label: 'Site Balance',   href: '/admin/balance/site',   icon: MapPin },
        { label: 'Vendor Balance', href: '/admin/balance/vendor', icon: Wallet },
      ],
    },
    { type: 'link', label: 'Payments', href: '/admin/payments', icon: CreditCard  },
    {
      type: 'group', label: 'Reports', href: '/admin/reports', icon: BarChart2,
      children: [
        { label: 'Combined Report', href: '/admin/reports',                 icon: BarChart2 },
        { label: 'Vendor Payments', href: '/admin/reports/vendor-payments', icon: Wallet    },
      ],
    },
  ],
  site_supervisor: [
    {
      type: 'group', label: 'Invoices', href: '/site-supervisor/my-invoices', icon: FileText,
      children: [
        { label: 'My Invoices',    href: '/site-supervisor/my-invoices',  icon: ClipboardList },
        { label: 'Site Invoices',  href: '/site-supervisor/invoices',     icon: FileText },
        { label: 'Submit Invoice', href: '/site-supervisor/invoices/new', icon: PlusCircle },
      ],
    },
    {
      type: 'group', label: 'Bills', href: '/site-supervisor/my-bills', icon: ReceiptText,
      children: [
        { label: 'My Bills',    href: '/site-supervisor/my-bills',  icon: ClipboardList },
        { label: 'Site Bills', href: '/site-supervisor/bills',      icon: ReceiptText },
        { label: 'Submit Bill', href: '/site-supervisor/bills/new', icon: PlusCircle },
      ],
    },
    {
      type: 'group', label: 'Requests', href: '/site-supervisor/requests/work-done', icon: ClipboardCheck,
      children: [
        { label: 'Work Done', href: '/site-supervisor/requests/work-done', icon: ClipboardCheck },
        { label: 'Demand',    href: '/site-supervisor/requests/demand',    icon: FileText        },
        { label: 'GRN',       href: '/site-supervisor/requests/grn',       icon: PackageCheck    },
      ],
    },
  ],
  accountant: [
    {
      type: 'group', label: 'Invoices', href: '/accountant/invoices', icon: FileText,
      children: [
        { label: 'All Invoices',   href: '/accountant/invoices',     icon: FileText      },
        { label: 'My Invoices',    href: '/accountant/my-invoices',  icon: ClipboardList },
        { label: 'Submit Invoice', href: '/accountant/invoices/new', icon: PlusCircle    },
      ],
    },
    {
      type: 'group', label: 'Bills', href: '/accountant/bills', icon: ReceiptText,
      children: [
        { label: 'All Bills',   href: '/accountant/bills',     icon: ReceiptText   },
        { label: 'My Bills',    href: '/accountant/my-bills',  icon: ClipboardList },
        { label: 'Submit Bill', href: '/accountant/bills/new', icon: PlusCircle    },
      ],
    },
    { type: 'link', label: 'Tasks',       href: '/admin/tasks',             icon: ListChecks },
    { type: 'link', label: 'Sites',       href: '/admin/sites',             icon: MapPin     },
    { type: 'link', label: 'Vendors',     href: '/admin/vendors',           icon: Users      },
    { type: 'link', label: 'Users',       href: '/admin/users',             icon: Users      },
    { type: 'link', label: 'Contractors', href: '/admin/contractors',       icon: HardHat    },
    { type: 'link', label: 'Site Assignments', href: '/admin/site-assignments', icon: MapPin },
    { type: 'link', label: 'Contractor Bills', href: '/admin/contractor-bills', icon: ReceiptText },
    { type: 'link', label: 'Contractor Payments', href: '/admin/contractor-payments', icon: Wallet },
    {
      type: 'group', label: 'Requests', href: '/admin/requests/work-done', icon: ClipboardCheck,
      children: [
        { label: 'Work Done', href: '/admin/requests/work-done', icon: ClipboardCheck },
        { label: 'Demand',    href: '/admin/requests/demand',    icon: FileText        },
        { label: 'GRN',       href: '/admin/requests/grn',        icon: PackageCheck    },
      ],
    },
    {
      type: 'group', label: 'Balance', href: '/accountant/balance', icon: Scale,
      children: [
        { label: 'Site Balance',   href: '/accountant/balance/site',   icon: MapPin },
        { label: 'Vendor Balance', href: '/accountant/balance/vendor', icon: Wallet },
      ],
    },
    { type: 'link', label: 'Payments', href: '/accountant/payments', icon: CreditCard },
    {
      type: 'group', label: 'Reports', href: '/accountant/reports', icon: BarChart2,
      children: [
        { label: 'Combined Report', href: '/accountant/reports',                 icon: BarChart2 },
        { label: 'Vendor Payments', href: '/accountant/reports/vendor-payments', icon: Wallet    },
      ],
    },
  ],
};

const roleLabel: Record<string, string> = {
  admin: 'Admin', site_supervisor: 'Site Supervisor', accountant: 'Accountant',
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router   = useRouter();
  const user     = getUser();
  const nav      = user ? navByRole[user.role as keyof typeof navByRole] ?? [] : [];

  // Auto-open groups whose child matches current path
  const initialOpen = nav
    .filter((e): e is NavGroup => e.type === 'group')
    .filter((g) => g.children.some((c) => pathname === c.href))
    .map((g) => g.href);
  const [openGroups, setOpenGroups] = useState<string[]>(initialOpen);

  function toggleGroup(href: string) {
    setOpenGroups((prev) =>
      prev.includes(href) ? [] : [href],
    );
  }

  return (
    <AuthGuard>
      <div className="flex h-screen overflow-hidden">
        {/* Sidebar */}
        <aside className="w-60 flex flex-col shrink-0" style={{ background: 'var(--navy)' }}>

          {/* Brand */}
          <div
            className="flex items-center gap-3 px-5 py-5"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
          >
            <Logo size={34} />
            <div>
              <p className="text-white font-semibold text-sm" style={{ fontFamily: 'var(--font-heading)' }}>
                SiteLedger
              </p>
              <p className="text-xs" style={{ color: 'var(--amber)' }}>
                {user ? roleLabel[user.role] : ''}
              </p>
            </div>
          </div>

          {/* Nav items */}
          <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-0.5">
            {nav.map((entry) => {
              if (entry.type === 'link') {
                const active = pathname === entry.href;
                return (
                  <Link
                    key={entry.href}
                    href={entry.href}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all"
                    style={{
                      background: active ? 'rgba(232,163,61,0.15)' : 'transparent',
                      color:      active ? 'var(--amber)' : 'rgba(255,255,255,0.6)',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    <entry.icon size={15} strokeWidth={active ? 2.2 : 1.8} />
                    {entry.label}
                  </Link>
                );
              }

              // Group
              const groupActive = entry.children.some((c) => pathname === c.href);
              const isOpen = openGroups.includes(entry.href);
              return (
                <div key={entry.href}>
                  {/* Group trigger */}
                  <button
                    onClick={() => toggleGroup(entry.href)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm w-full transition-all cursor-pointer"
                    style={{
                      background: groupActive && !isOpen ? 'rgba(232,163,61,0.1)' : 'transparent',
                      color:      groupActive ? 'var(--amber)' : 'rgba(255,255,255,0.6)',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    <entry.icon size={15} strokeWidth={groupActive ? 2.2 : 1.8} />
                    <span className="flex-1 text-left">{entry.label}</span>
                    <ChevronDown
                      size={13}
                      strokeWidth={2}
                      style={{
                        transition: 'transform 0.2s',
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        opacity: 0.5,
                      }}
                    />
                  </button>

                  {/* Children — animated via grid trick */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateRows: isOpen ? '1fr' : '0fr',
                      transition: 'grid-template-rows 0.25s ease',
                    }}
                  >
                    <div style={{ overflow: 'hidden' }}>
                      <div
                        className="ml-3 mb-0.5 space-y-0.5"
                        style={{ borderLeft: '1px solid rgba(255,255,255,0.08)', paddingLeft: '10px' }}
                      >
                        {entry.children.map(({ label, href, icon: Icon }) => {
                          const active = pathname === href;
                          return (
                            <Link
                              key={href}
                              href={href}
                              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all"
                              style={{
                                background: active ? 'rgba(232,163,61,0.15)' : 'transparent',
                                color:      active ? 'var(--amber)' : 'rgba(255,255,255,0.6)',
                                fontFamily: 'var(--font-body)',
                              }}
                            >
                              <Icon size={13} strokeWidth={active ? 2.2 : 1.8} />
                              {label}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </nav>

          {/* User footer */}
          <div
            className="shrink-0 px-3 pt-3 pb-4"
            style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div className="flex items-center gap-2.5 px-3 mb-2">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                style={{ background: 'var(--amber)' }}
              >
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">{user?.name}</p>
                <p className="text-xs truncate" style={{ color: 'rgba(255,255,255,0.35)' }}>{user?.email}</p>
              </div>
            </div>
            <button
              onClick={() => { clearAuth(); store.dispatch(baseApi.util.resetApiState()); router.replace('/login'); }}
              className="flex items-center gap-2 px-3 py-2 w-full rounded-lg text-sm transition-all cursor-pointer"
              style={{ color: 'rgba(255,255,255,0.45)', fontFamily: 'var(--font-body)' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <LogOut size={14} />
              Sign out
            </button>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 overflow-y-auto" style={{ background: 'var(--paper)' }}>
          <div className="p-8">{children}</div>
        </main>
      </div>
    </AuthGuard>
  );
}
