import { render } from '@testing-library/react';

import 'shared/components/MarkDownEditor/MarkDownEditor.utils';

import { EditorUiType } from '../EditorController.types';
import { Editor } from './Editor';

// Use the real md-editor-rt instead of the global mock
vi.unmock('shared/components/FormComponents/EditorController/Editor/Editor.styles');

describe('Editor', () => {
  test('renders a fenced code block without crashing', () => {
    const value = '```\nfunction test() {\n  console.log("hi");\n}\n```';

    const { container } = render(
      <Editor
        editorId="editor"
        value={value}
        onChange={vi.fn()}
        onInsert={vi.fn()}
        onFileExceeded={vi.fn()}
        onIncorrectFileFormat={vi.fn()}
        uiType={EditorUiType.Primary}
      />,
    );

    expect(container.querySelector('.md-editor-preview pre code')).toBeInTheDocument();
  });
});
