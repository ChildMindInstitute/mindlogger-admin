import { render } from '@testing-library/react';

import { getHighlightedMarkdown, getHighlightedText } from './getHighlightedText';

describe('getHighlightedText', () => {
  test('wraps every match in a highlighted mark', () => {
    const { container } = render(getHighlightedText('Mood and more mood', 'mood'));
    const marks = container.querySelectorAll('mark.highlighted-text');

    expect(container).toHaveTextContent('Mood and more mood');
    expect(marks).toHaveLength(2);
    expect(marks[0]).toHaveTextContent('Mood');
    expect(marks[1]).toHaveTextContent('mood');
  });

  test('matches search text with regular expression characters literally', () => {
    const { container } = render(getHighlightedText('Score (total) and score', '(total)'));
    const marks = container.querySelectorAll('mark.highlighted-text');

    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveTextContent('(total)');
  });

  test.each([
    ['without search', ''],
    ['with search', 'img'],
  ])('shows HTML in the text as typed %s', (_, search) => {
    const text = 'Week <1> <img src=x onerror=alert(1)>';
    const { container } = render(getHighlightedText(text, search));

    expect(container).toHaveTextContent(text);
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });
});

describe('getHighlightedMarkdown', () => {
  test('wraps every match in a highlighted mark', () => {
    expect(getHighlightedMarkdown('**Mood** and $& mood', 'mood')).toBe(
      '**<mark class="highlighted-text">Mood</mark>** and $& <mark class="highlighted-text">mood</mark>',
    );
  });

  test('returns the Markdown unchanged without search', () => {
    expect(getHighlightedMarkdown('**Mood**', '')).toBe('**Mood**');
  });
});
