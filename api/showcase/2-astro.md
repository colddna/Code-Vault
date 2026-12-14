---
name: ASTRO
description: Content sites with Astro: pages, layouts, content collections, islands.
---

## React island with client:load

tags: islands, hydration, react

### Prompt

Add a Save button to each article page. The page itself should stay static HTML; only the button should be interactive and remember its state.

### Notes

Astro ships zero JavaScript by default. A client:* directive turns one component into an "island" that hydrates in the browser. client:load hydrates right away; client:idle waits until the browser is idle; client:visible waits until it scrolls into view.

### Code

````astro
---
import BaseLayout from '../../layouts/BaseLayout.astro';
import SaveButton from '../../components/SaveButton.jsx';
const { entry } = Astro.props;
const { Content } = await render(entry);
---
<BaseLayout title={entry.data.title}>
  <article>
    <h1>{entry.data.title}</h1>
    <Content />
    <SaveButton client:load articleSlug={entry.id} />
  </article>
</BaseLayout>
````

## Island state saved in localStorage

tags: islands, localstorage, usestate

### Prompt

Make the Save button remember whether each article is saved, using localStorage.

### Notes

localStorage only exists in the browser, so read it inside useEffect (after hydration), never at the top of the component.

### Code

````jsx
import { useEffect, useState } from 'react';

export default function SaveButton({ articleSlug }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(localStorage.getItem(`save:${articleSlug}`) === 'saved');
  }, [articleSlug]);

  function handleClick() {
    const next = !saved;
    setSaved(next);
    localStorage.setItem(`save:${articleSlug}`, next ? 'saved' : 'unsaved');
  }

  return <button onClick={handleClick}>{saved ? 'SAVED' : 'SAVE'}</button>;
}
````

## Dynamic article pages with getStaticPaths

tags: routing, content collections, static

### Prompt

Generate one page per article in my content collection at /articles/[slug].

### Notes

In a static Astro site, a [slug] page must export getStaticPaths so Astro knows every page to build ahead of time.

### Code

````astro
---
import { getCollection } from 'astro:content';

export async function getStaticPaths() {
  const articles = await getCollection('articles');
  return articles.map((entry) => ({
    params: { slug: entry.id },
    props: { entry },
  }));
}
---
````
