import { render } from '@testing-library/react';

import { SanitizedMdPreview } from './SanitizedMarkDown';

describe('SanitizedMdPreview', () => {
  // md-editor-rt's built-in XSS filter keeps `<iframe src>`, DOMPurify removes it
  test('sanitizes rendered HTML with DOMPurify', () => {
    const { container } = render(
      <SanitizedMdPreview
        modelValue={'before\n\n<iframe src="https://example.com"></iframe>\n\nafter'}
      />,
    );

    expect(container).toHaveTextContent('before');
    expect(container).toHaveTextContent('after');
    expect(container.querySelector('iframe')).not.toBeInTheDocument();
  });

  test('keeps links that open in a new tab', () => {
    const { container } = render(
      <SanitizedMdPreview modelValue={'<a href="https://example.com" target="_blank">link</a>'} />,
    );

    expect(container.querySelector('a')).toHaveAttribute('target', '_blank');
  });
});
