import i18n from 'i18n';

import { getDictionaryObject, getSanitizedContent } from './forms';

describe('forms', () => {
  describe('getSanitizedContent', () => {
    test.each([
      [`before\n<script>alert('test 3')</script>\nafter`, 'before\n\nafter'],
      ['', ''],
      [
        '[video-link](https://web.org/someContent.mp4)',
        '[video-link](https://web.org/someContent.mp4)',
      ],
      [
        '![image-link-preview](https://web.org/someContent.jpg)',
        '![image-link-preview](https://web.org/someContent.jpg)',
      ],
      [
        '<a href="https://web.org/test.mp4">video-link</a>',
        '<a href="https://web.org/test.mp4">video-link</a>',
      ],
      [
        `<a target="_blank" href="https://www.test.org">Opens in new tab</a>`,
        '<a target="_blank" href="https://www.test.org">Opens in new tab</a>',
      ],
      ['<p>a &lt; b &gt; c</p>', '<p>a &lt; b &gt; c</p>'],
      [
        '<code>&lt;img src=x onerror=alert(1)&gt;</code>',
        '<code>&lt;img src=x onerror=alert(1)&gt;</code>',
      ],
      [
        '<form action="https://web.org/login"><input type="password"><button>Sign in</button></form>',
        'Sign in',
      ],
      ['<p>x</p><style>p { display: none }</style>', '<p>x</p>'],
      ['<input type="checkbox" checked>', '<input type="checkbox" checked="" disabled="">'],
      ['<a href="ftp://web.org/f">ftp</a>', '<a>ftp</a>'],
      ['<a href="matrix:r/room">matrix</a>', '<a>matrix</a>'],
      ['<a href="foo/bar">relative</a>', '<a href="foo/bar">relative</a>'],
      ['<img src="data:image/png;base64,AAAA">', '<img src="data:image/png;base64,AAAA">'],
    ])('when content is "%s" then returns the content %s', (content, expected) => {
      expect(getSanitizedContent(content)).toEqual(expected);
    });
  });

  describe('getDictionaryObject', () => {
    test('returns user input unchanged under the current language', () => {
      const input = `Week <1> & a < b\n> quote\n<script>alert('x')</script>`;

      expect(getDictionaryObject(input)).toEqual({ [i18n.language]: input });
    });

    test('returns an existing dictionary unchanged', () => {
      const dictionary = { en: 'a < b', fr: 'a > b' };

      expect(getDictionaryObject(dictionary)).toBe(dictionary);
    });

    test('returns an empty string for missing input', () => {
      expect(getDictionaryObject(undefined)).toEqual({ [i18n.language]: '' });
    });
  });
});
