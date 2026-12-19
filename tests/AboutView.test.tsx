import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AboutView } from '../src/components/AboutView';

describe('AboutView customer-facing content', () => {
  it('communicates the vehicle shopping experience without implementation details', () => {
    const html = renderToStaticMarkup(<AboutView />);
    expect(html).toContain('Find the drive that');
    expect(html).toContain('A better way to explore your next car.');
    expect(html).not.toContain('React');
    expect(html).not.toContain('TypeScript');
    expect(html).not.toContain('Firebase');
    expect(html).not.toContain('Firestore');
    expect(html).not.toContain('Portfolio Automotive Marketplace');
  });
});
