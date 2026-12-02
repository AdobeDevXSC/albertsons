import { Render } from '@dropins/tools/lib.js';
import { loadCSS } from './aem.js';

/**
 * Dialog used by the Commerce drop-in blocks (cart, mini-cart, checkout).
 * Kept separate from blocks/modal, which opens fragment links for authors and
 * already owns the `.modal` class and the default export that EDS decorates blocks with.
 */
export default async function createModal(contentNodes) {
  await loadCSS(`${window.hlx.codeBasePath}/styles/commerce-modal.css`);
  const dialog = document.createElement('dialog');
  dialog.setAttribute('tabindex', 1);
  dialog.setAttribute('role', 'dialog');

  const dialogContent = document.createElement('div');
  dialogContent.classList.add('modal-content');
  dialogContent.append(...contentNodes);
  dialog.append(dialogContent);

  const closeModal = (reason = '') => {
    dialog.close(reason);
    dialog.querySelectorAll('[data-dropin-container]').forEach(Render.unmount);
  };

  const closeButton = document.createElement('button');
  closeButton.classList.add('close-button');
  closeButton.setAttribute('aria-label', 'Close');
  closeButton.setAttribute('data-dismiss', 'modal');
  closeButton.type = 'button';
  closeButton.innerHTML = '<span class="icon icon-close"></span>';
  closeButton.addEventListener('click', () => closeModal('button'));
  dialog.append(closeButton);

  // close dialog on clicks outside the dialog. https://stackoverflow.com/a/70593278/79461
  dialog.addEventListener('click', (event) => {
    if (event.pointerType !== 'mouse') return;

    const dialogDimensions = dialog.getBoundingClientRect();
    if (
      event.clientX < dialogDimensions.left
      || event.clientX > dialogDimensions.right
      || event.clientY < dialogDimensions.top
      || event.clientY > dialogDimensions.bottom
    ) {
      closeModal('backdrop');
    }
  });

  const block = document.createElement('div');
  block.classList.add('commerce-modal');
  document.querySelector('main').append(block);

  dialog.addEventListener('close', () => {
    document.body.classList.remove('commerce-modal-open');
    block.dispatchEvent(new CustomEvent('close', { detail: { reason: dialog.returnValue } }));
    block.remove();
  });

  block.append(dialog);

  return {
    block,
    removeModal: () => closeModal(),
    showModal: () => {
      dialog.showModal();
      // Google Chrome restores the scroll position when the dialog is reopened,
      // so we need to reset it.
      setTimeout(() => {
        dialogContent.scrollTop = 0;
      }, 0);

      // Focus the first input when content is fully loaded using MutationObserver.
      const observer = new MutationObserver(() => {
        const firstInput = dialogContent.querySelector('input');
        if (firstInput) {
          firstInput.focus();
          observer.disconnect();
        }
      });

      observer.observe(dialogContent, { childList: true, subtree: true });

      document.body.classList.add('commerce-modal-open');
    },
  };
}
