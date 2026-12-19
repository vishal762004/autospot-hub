import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Header } from '../src/components/Header';
import type { User as FirebaseUser } from 'firebase/auth';

function renderHeader(currentUser: FirebaseUser | null, cartCount = 0) {
  return renderToStaticMarkup(
    <Header
      activeTab="home"
      setActiveTab={vi.fn()}
      cartCount={cartCount}
      onOpenCart={vi.fn()}
      onOpenTestDrive={vi.fn()}
      searchQuery=""
      setSearchQuery={vi.fn()}
      currentUser={currentUser}
      isAdmin={false}
      onOpenAuthModal={vi.fn()}
      onLogout={vi.fn()}
    />,
  );
}

describe('responsive dealership header', () => {
  it('keeps the brand name on one line and reserves space for the logo when signed in', () => {
    const user = { uid: 'user-a', email: 'vishal@example.com', displayName: 'Vishal' } as unknown as FirebaseUser;
    const html = renderHeader(user, 2);

    expect(html).toContain('w-[210px]');
    expect(html).toContain('whitespace-nowrap');
    expect(html).toContain('AUTO SPOT HUB');
  });

  it('never displays a cart item badge to a signed-out visitor', () => {
    const html = renderHeader(null, 3);
    expect(html).not.toContain('animate-bounce');
    expect(html).toContain('Sign In');
  });

  it('shows the cart item badge only for an authenticated customer', () => {
    const user = { uid: 'user-a', email: 'vishal@example.com', displayName: 'Vishal' } as unknown as FirebaseUser;
    const html = renderHeader(user, 3);
    expect(html).toContain('animate-bounce');
    expect(html).toContain('>3</span>');
  });
});
