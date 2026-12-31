import DOMPurify from 'dompurify';

import i18n from 'i18n';

const { t } = i18n;

// Allow only disabled checkboxes for task lists
DOMPurify.addHook('uponSanitizeElement', (node, data) => {
  if (data.tagName !== 'input') return;

  const input = node as Element;
  if (input.getAttribute('type') === 'checkbox') {
    input.setAttribute('disabled', '');
  } else {
    input.remove();
  }
});

// Allow data: URIs for image sources only
DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
  if (
    ['href', 'src'].includes(data.attrName) &&
    node.nodeName !== 'IMG' &&
    /^\s*data:/i.test(data.attrValue)
  ) {
    data.keepAttr = false;
  }
});

// Allow default tags and attributes, including media but excluding event handlers
export const getSanitizedContent = (content: string) =>
  DOMPurify.sanitize(content, {
    // Forbid SVG and MathML that DOMPurify allows by default
    USE_PROFILES: { html: true },
    // Allow target attribute on links
    ADD_ATTR: ['target'],
    // Forbid non-formatting tags that DOMPurify allows by default
    FORBID_TAGS: [
      'button',
      'datalist',
      'dialog',
      'fieldset',
      'font',
      'form',
      'label',
      'legend',
      'optgroup',
      'option',
      'output',
      'select',
      'style',
      'template',
      'textarea',
    ],
    // Allow http(s), mailto, tel and relative links
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.-]+(?:[^a-z+.:-]|$))/i,
  });

export const getDictionaryText = (description?: string | Record<string, string>) => {
  if (!description) return '';

  const { language } = i18n;

  return (typeof description === 'object' ? description[language] : description) ?? '';
};

export const getDictionaryObject = (description?: string | Record<string, string>) => {
  if (typeof description === 'object') return description;

  const { language } = i18n;

  return {
    [language]: description ?? '',
  };
};

export const getMaxLengthValidationError = ({ max }: { max: number }) =>
  t('visibilityDecreasesOverMaxCharacters', { max });

export const getIsRequiredValidateMessage = (field: string, props?: Record<string, string>) =>
  t('validationMessages.isRequired', { field: t(field), ...props });
