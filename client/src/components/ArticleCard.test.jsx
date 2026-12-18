import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api } from '../api/client.js';
import { BookmarksProvider } from '../context/BookmarksContext.jsx';
import { HistoryProvider } from '../context/HistoryContext.jsx';
import { sampleArticle } from '../test/apiMock.js';
import ArticleCard from './ArticleCard.jsx';

vi.mock('../api/client.js', async () => (await import('../test/apiMock.js')).mockApiModule());

function renderCard(article = sampleArticle, props = {}) {
  return render(
    <BookmarksProvider>
      <HistoryProvider>
        <ArticleCard article={article} categoryLabel="Technology" {...props} />
      </HistoryProvider>
    </BookmarksProvider>,
  );
}

// jsdom cannot open new tabs; stop the browser's default action after React has handled the click.
const preventNavigation = (e) => e.preventDefault();
beforeEach(() => document.addEventListener('click', preventNavigation));
afterEach(() => document.removeEventListener('click', preventNavigation));

describe('ArticleCard', () => {
  test('shows the story and opens it safely in a new tab', () => {
    renderCard();
    const link = screen.getByRole('link', { name: /a new chip breaks records/i });
    expect(link).toHaveAttribute('href', sampleArticle.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('Example News')).toBeInTheDocument();
    expect(screen.getByText('Technology')).toBeInTheDocument();
  });

  test('an unsafe link is not rendered as a link', () => {
    renderCard({ ...sampleArticle, url: 'javascript:alert(1)' });
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  test('the star saves the story and a second click removes it', async () => {
    const user = userEvent.setup();
    renderCard();
    await waitFor(() => expect(api.bookmarks).toHaveBeenCalled());

    const star = screen.getByRole('button', { name: /save for later/i });
    expect(star).toHaveAttribute('aria-pressed', 'false');

    await user.click(star);
    expect(api.addBookmark).toHaveBeenCalledWith(sampleArticle);
    const saved = screen.getByRole('button', { name: /remove from saved/i });
    expect(saved).toHaveAttribute('aria-pressed', 'true');

    await user.click(saved);
    await waitFor(() => expect(api.removeBookmark).toHaveBeenCalledWith(sampleArticle.id));
    expect(screen.getByRole('button', { name: /save for later/i })).toBeInTheDocument();
  });

  test('clicking the star does not count as reading the story', async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(screen.getByRole('button', { name: /save for later/i }));
    expect(api.markRead).not.toHaveBeenCalled();
  });

  test('opening the story marks it as read', async () => {
    const user = userEvent.setup();
    const { container } = renderCard();
    await waitFor(() => expect(api.history).toHaveBeenCalled());
    expect(screen.queryByText('✓ Read')).not.toBeInTheDocument();

    await user.click(screen.getByRole('link'));
    expect(api.markRead).toHaveBeenCalledWith(sampleArticle);
    expect(within(container).getByText('✓ Read')).toBeInTheDocument();
    expect(container.querySelector('.card')).toHaveClass('card--read');
  });

  test('stories from the reading history are shown as read', async () => {
    api.history.mockResolvedValueOnce({ history: [{ ...sampleArticle, readAt: new Date().toISOString() }] });
    renderCard();
    expect(await screen.findByText('✓ Read')).toBeInTheDocument();
  });

  test('the read state can be hidden (History tab)', async () => {
    api.history.mockResolvedValueOnce({ history: [sampleArticle] });
    renderCard(sampleArticle, { showRead: false });
    await waitFor(() => expect(api.history).toHaveBeenCalled());
    expect(screen.queryByText('✓ Read')).not.toBeInTheDocument();
  });
});
