import { forwardRef } from 'react';
import { EditorProps, MdEditor, MdPreview, MdPreviewProps } from 'md-editor-rt';

import { getSanitizedContent } from 'shared/utils/forms';

// Markdown is rendered with `html: true`, so always sanitize the HTML before
// md-editor-rt inserts it into the page
export const SanitizedMdEditor = forwardRef<unknown, EditorProps>((props, ref) => (
  <MdEditor {...props} ref={ref} sanitize={getSanitizedContent} noKatex noMermaid />
));

SanitizedMdEditor.displayName = 'SanitizedMdEditor';

export const SanitizedMdPreview = forwardRef<unknown, MdPreviewProps>((props, ref) => (
  <MdPreview {...props} ref={ref} sanitize={getSanitizedContent} noKatex noMermaid />
));

SanitizedMdPreview.displayName = 'SanitizedMdPreview';
