import { rootLink, CUSTOMER_FORGOTPASSWORD_PATH } from '../../scripts/commerce.js';

/**
 * Renders the Commerce sign-in form into the header account panel.
 * Called lazily the first time a signed-out visitor opens the panel.
 * @param {Element} container Element the SignIn drop-in is mounted into
 */
export default async function initSignIn(container) {
  const [{ render }, { SignIn }] = await Promise.all([
    import('@dropins/storefront-auth/render.js'),
    import('@dropins/storefront-auth/containers/SignIn.js'),
  ]);
  render.render(SignIn, {
    onSuccessCallback: () => window.location.reload(),
    formSize: 'small',
    routeForgotPassword: () => rootLink(CUSTOMER_FORGOTPASSWORD_PATH),
  })(container);
}
