# Ember Roasters · portfolio project

A responsive store front for a fictional specialty coffee roaster, built with **plain HTML, CSS and JavaScript** (no frameworks, no build step, no external assets).

## Features

- **Product catalogue** rendered from data, with roast filters, live search (debounced) and sorting
- **Shopping cart drawer** with quantities, subtotal, a free-shipping progress bar, and persistence in `localStorage`
- **Roast-finder quiz**: a 3-step form that scores answers and recommends a coffee
- **Pricing toggle** (monthly / yearly) with animated price change
- **Auto-playing testimonial carousel** that pauses on hover and focus
- **Dark mode** that follows the system setting and remembers your choice
- **Scroll animations** with `IntersectionObserver`, animated stat counters, active nav link on scroll
- **Newsletter form** with validation and error states
- **Motion design**: intro curtain, word-by-word headline reveal, mouse parallax in the hero, drifting background blobs, 3D tilt and light glare on product cards, a bag that flies into the cart, confetti on checkout, magnetic and shine buttons, a scroll progress bar, and a process line that draws itself
- Pure CSS illustrations (cup, steam, beans, coffee bags), so the page has zero image requests

## Accessibility

Skip link, semantic landmarks, ARIA labels and live regions, focus trap and Escape-to-close on the cart, visible focus rings, keyboard-friendly controls, and `prefers-reduced-motion` support.

## Run it

Open `index.html` in a browser. That's it.

## Deploy (free)

Push this folder to a GitHub repository, then turn on **Settings → Pages → Deploy from branch → main / root**. Netlify or Vercel drag-and-drop also work.

## Tech

HTML5 · CSS (custom properties, grid, `color-mix`, `:has`) · Vanilla JS (ES2020)
