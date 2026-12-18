import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookmarksProvider } from '../context/BookmarksContext.jsx';
import { HistoryProvider } from '../context/HistoryContext.jsx';
import { sampleArticle } from '../test/apiMock.js';
import ArticleList from './ArticleList.jsx';

vi.mock('../api/client.js', async () => (await import('../test/apiMock.js')).mockApiModule());

const renderList = (props) =>
  render(
    <BookmarksProvider>
      <HistoryProvider>
        <ArticleList articles={[]} status="success" hasMore={false} {...props} />
      </HistoryProvider>
    </BookmarksProvider>,
  );

describe('ArticleList', () => {
  test('shows placeholder cards while loading', () => {
    const { container } = renderList({ status: 'loading' });
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(container.querySelectorAll('.card--skeleton')).toHaveLength(6);
  });

  test('shows the error and lets the user try again', async () => {
    const retry = vi.fn();
    renderList({ status: 'error', error: new Error('The news source is unreachable.'), retry });
    expect(screen.getByText("Couldn't load the news")).toBeInTheDocument();
    expect(screen.getByText('The news source is unreachable.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  test('shows a message when there are no stories', () => {
    renderList({ emptyText: 'Nothing in your categories.' });
    expect(screen.getByText('No articles found')).toBeInTheDocument();
    expect(screen.getByText('Nothing in your categories.')).toBeInTheDocument();
  });

  test('lists the stories and offers "Load more" when there are more', async () => {
    const loadMore = vi.fn();
    const second = { ...sampleArticle, id: 'ffffffffffffffff', title: 'Second story', url: 'https://example.com/2' };
    renderList({ articles: [sampleArticle, second], hasMore: true, loadMore });
    expect(screen.getAllByRole('article')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: /load more stories/i }));
    expect(loadMore).toHaveBeenCalledTimes(1);
  });
});
