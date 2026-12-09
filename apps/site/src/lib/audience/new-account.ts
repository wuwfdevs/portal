// Shared by the confirm route (server) and the page that reads it (browser); no imports, so either can load it.

/**
 * Set for a few minutes on the redirect after a first sign-in, so the page the reader lands on can send `account_created` from the browser
 * (where the visitor's analytics choice is kept; the server sends no analytics). It holds only "1", is readable by the page's script, and is
 * cleared as soon as it is read (`components/Analytics/AccountCreated`).
 */
export const NEW_ACCOUNT_COOKIE = 'wuwf_new_account'
