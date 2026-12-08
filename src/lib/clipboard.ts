export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback (e.g. sandboxed iframe / non-HTTPS)
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.left = '-9999px';
  helper.style.top = '0';
  helper.style.opacity = '0';

  const previousSelection = document.getSelection();
  const savedRanges: Range[] = [];
  if (previousSelection) {
    for (let i = 0; i < previousSelection.rangeCount; i++) {
      savedRanges.push(previousSelection.getRangeAt(i));
    }
  }

  try {
    document.body.appendChild(helper);
    helper.focus({ preventScroll: true });
    helper.select();
    helper.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    if (helper.parentNode) {
      helper.parentNode.removeChild(helper);
    }
    if (previousSelection) {
      previousSelection.removeAllRanges();
      for (const range of savedRanges) {
        previousSelection.addRange(range);
      }
    }
  }
}
