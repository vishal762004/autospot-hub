
import React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReviewsSection } from '../src/components/ReviewsSection';
import type { Review } from '../src/types';

const mounted: Array<{ root: Root; container: HTMLDivElement }> = [];

function mountReviews(onAddGlobalReview = vi.fn()) {
  const container = document.createElement('div');
  document.body.appendChild(container);

  const root = createRoot(container);
  mounted.push({ root, container });

  act(() => {
    root.render(
      <ReviewsSection
        reviews={[]}
        onAddGlobalReview={onAddGlobalReview}
      />,
    );
  });

  return { container, onAddGlobalReview };
}

function setValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
) {
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(element),
    'value',
  )?.set;

  setter?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

afterEach(async () => {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => {
      root.unmount();
    });

    container.remove();
  }
});

describe('ReviewsSection community feedback', () => {
  it('submits a trimmed community review with the selected rating', async () => {
    const { container, onAddGlobalReview } = mountReviews();

    const openButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) =>
      button.textContent?.includes('Write a Community Review'),
    );

    await act(async () => {
      openButton?.click();
    });

    const name = container.querySelector(
      'input[placeholder="e.g. Your Name"]',
    ) as HTMLInputElement;

    const comment = container.querySelector(
      'textarea',
    ) as HTMLTextAreaElement;

    const fiveStar = container.querySelectorAll<HTMLButtonElement>(
      'form button[type="button"]',
    )[4];

    expect(fiveStar).toBeDefined();

    await act(async () => {
      setValue(name, '  Vishal Kumar  ');
      setValue(comment, '  Helpful showroom experience.  ');
      fiveStar?.click();
    });

    const publish = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) =>
      button.textContent?.includes('Publish Review'),
    );

    await act(async () => {
      publish?.click();
    });

    expect(onAddGlobalReview).toHaveBeenCalledOnce();

    expect(onAddGlobalReview).toHaveBeenCalledWith({
      name: 'Vishal Kumar',
      rating: 5,
      comment: 'Helpful showroom experience.',
      verified: false,
      helpfulCount: 0,
    });

    expect(container.textContent).not.toContain(
      'Write a Dealership Review',
    );
  });

  it('does not submit an empty review', async () => {
    const { container, onAddGlobalReview } = mountReviews();

    const openButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) =>
      button.textContent?.includes('Write a Community Review'),
    );

    await act(async () => {
      openButton?.click();
    });

    const publish = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) =>
      button.textContent?.includes('Publish Review'),
    );

    await act(async () => {
      publish?.click();
    });

    expect(onAddGlobalReview).not.toHaveBeenCalled();
  });
});
