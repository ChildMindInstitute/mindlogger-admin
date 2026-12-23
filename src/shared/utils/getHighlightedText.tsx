import { Box } from '@mui/material';

const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getSearchPattern = (search: string) => new RegExp(`(${escapeRegExp(search)})`, 'gi');

// Text goes in as React text nodes, so a name or description containing HTML
// shows as typed
export const getHighlightedText = (text: string, search: string) => {
  if (!search) return <Box component="span">{text}</Box>;

  // Splitting on a capturing group puts the matches at odd indices
  const parts = text.split(getSearchPattern(search));

  return (
    <Box component="span">
      {parts.map((part, index) =>
        index % 2 ? (
          <mark key={index} className="highlighted-text">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </Box>
  );
};

// Only for Markdown shown in a sanitized preview, which renders the `<mark>`
// tags and removes anything unsafe
export const getHighlightedMarkdown = (markdown: string, search: string) =>
  search
    ? markdown.replace(
        getSearchPattern(search),
        (match) => `<mark class="highlighted-text">${match}</mark>`,
      )
    : markdown;
