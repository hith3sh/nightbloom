declare namespace App {
  interface Locals {
    admin: import('./lib/auth').AdminUser | null;
    /** Set for storefront pages only. */
    site: import('./lib/site').Site;
  }
}
