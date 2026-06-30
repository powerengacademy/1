'use client';

import Link from 'next/link';
import {
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui';

/**
 * AccountMenu — avatar dropdown for the app shell. Holds the IA that's no longer
 * on the collapsed top bar (My Academy, Progress, My courses, Account) plus a REAL
 * sign-out. "My courses" points a signed-in user at their enrolled-course
 * management on /account — NOT the public marketing catalog.
 *
 * Sign-out POSTs to /api/auth/signout (createAuthClient().signOut() clears the
 * Supabase session cookies via Set-Cookie) and then navigates to /login. It is
 * done in onSelect with fetch — NOT an in-menu <form>, because Radix unmounts the
 * menu content on select and would abort the form submit; and NOT a bare
 * <Link href="/login">, which left the session intact and bounced the user back in.
 */
export function AccountMenu({
  initials = 'PE',
  label = 'Account',
  isAdmin = false,
}: {
  initials?: string;
  label?: string;
  /** Surfaces the founder/admin dashboard link. Set from profile.role === 'admin'. */
  isAdmin?: boolean;
}) {
  const signOut = (e: Event): void => {
    e.preventDefault(); // keep the menu from racing; we navigate explicitly
    void fetch('/api/auth/signout', { method: 'POST' }).finally(() => {
      window.location.assign('/login');
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="grid h-11 w-11 place-items-center rounded-full transition-transform duration-fast ease-standard hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      >
        <Avatar className="h-9 w-9">
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isAdmin && (
          <>
            <DropdownMenuItem asChild>
              <Link href="/admin">Admin</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem asChild>
          <Link href="/academy">My Academy</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/dashboard">Progress</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/account">Account &amp; courses</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/help">Help &amp; support</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOut}>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
