import { useEffect } from 'react';

// Keeps the browser tab title, description, canonical link and robots rule in step with the page the visitor is on.
// index.html carries the same values for the home page (so crawlers that do not run JavaScript still see them);
// this hook updates them when someone moves between pages inside the app. Private pages pass noindex.
const SITE = 'https://misamembership.online';

interface PageMeta {
  title: string;
  description?: string;
  path?: string;
  noindex?: boolean;
}

const upsert = (selector: string, create: () => HTMLElement, apply: (el: HTMLElement) => void) => {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  apply(el);
};

const metaByName = (name: string, content: string) =>
  upsert(`meta[name="${name}"]`, () => { const m = document.createElement('meta'); m.setAttribute('name', name); return m; },
    (el) => el.setAttribute('content', content));

const metaByProperty = (property: string, content: string) =>
  upsert(`meta[property="${property}"]`, () => { const m = document.createElement('meta'); m.setAttribute('property', property); return m; },
    (el) => el.setAttribute('content', content));

export const usePageMeta = ({ title, description, path, noindex = false }: PageMeta) => {
  useEffect(() => {
    const url = SITE + (path ?? window.location.pathname);
    document.title = title;
    upsert('link[rel="canonical"]', () => { const l = document.createElement('link'); l.setAttribute('rel', 'canonical'); return l; },
      (el) => el.setAttribute('href', url));
    metaByName('robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    metaByProperty('og:title', title);
    metaByProperty('og:url', url);
    metaByName('twitter:title', title);
    if (description) {
      metaByName('description', description);
      metaByProperty('og:description', description);
      metaByName('twitter:description', description);
    }
  }, [title, description, path, noindex]);
};
