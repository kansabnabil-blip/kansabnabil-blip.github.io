/*
 * Motion layer for the portfolio (built to assets/fx/fx.js by `npm run build`).
 *  - Lenis smooth scroll, driven by GSAP's ticker so ScrollTrigger and Lenis share one clock
 *  - GSAP ScrollTrigger reveals for every section's content
 *  - React Bits islands: BlurText (hero title), LightRays (hero background),
 *    CountUp (numbers) and StarBorder (primary button)
 * Texts and colours come from the page itself; nothing here runs when the
 * visitor asks for reduced motion, so the page stays exactly as before.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

import BlurText from './react-bits/BlurText.jsx';
import CountUp from './react-bits/CountUp.jsx';
import LightRays from './react-bits/LightRays.jsx';
import StarBorder from './react-bits/StarBorder.jsx';

const html = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const LITE = html.classList.contains('lite');
const cssVar = name => getComputedStyle(html).getPropertyValue(name).trim();
const themeNow = () => (html.dataset.theme === 'dark' ? 'dark' : 'light');

/* Re-render when the site's light/dark toggle changes data-theme. */
function useTheme() {
  const [theme, setTheme] = useState(themeNow);
  useEffect(() => {
    const mo = new MutationObserver(() => setTheme(themeNow()));
    mo.observe(html, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);
  return theme;
}

/* Runs fn once the loader has lifted (the inline script fires `intro`). */
function afterIntro(fn) {
  if (window.__intro) fn(true);
  else addEventListener('intro', () => fn(false), { once: true });
}

/* ---------- 1. Lenis + GSAP ticker ---------- */
function smoothScroll() {
  const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // In-page links (#about, #contact, …) glide with Lenis instead of jumping.
  // Lenis already honours the page's scroll-padding-top (the fixed header).
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]');
    const id = a && a.getAttribute('href');
    if (!id || id === '#') return;
    const target = document.getElementById(decodeURIComponent(id.slice(1)));
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, { duration: 1.4 });
    history.pushState(null, '', id);
  });
  const top = $('#totop');
  if (top) top.onclick = () => lenis.scrollTo(0, { duration: 1.4 });

  window.lenis = lenis;
}

/* ---------- 3. Section reveals with ScrollTrigger ---------- */
function sectionReveals() {
  // Hero items keep their intro; everything else (.rv) is revealed by GSAP.
  const items = $$('.rv').filter(el => !el.closest('.hero') && !el.classList.contains('in'));
  html.classList.add('fx'); // tells the inline observer to leave .rv to GSAP
  ScrollTrigger.batch(items, {
    start: 'top 90%',
    once: true,
    onEnter: batch => {
      batch = batch.filter(el => !el.classList.contains('in'));
      if (!batch.length) return;
      batch.forEach(el => (el.style.transition = 'none'));
      gsap.fromTo(
        batch,
        { opacity: 0, y: 32 },
        {
          opacity: 1,
          y: 0,
          duration: 1.1,
          ease: 'power3.out',
          stagger: 0.08,
          overwrite: true,
          onComplete: () =>
            batch.forEach(el => {
              el.classList.add('in');
              gsap.set(el, { clearProps: 'opacity,transform' });
              requestAnimationFrame(() => (el.style.transition = ''));
            })
        }
      );
    }
  });
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);
  addEventListener('load', refresh);
}

/* ---------- 1. Title with BlurText ---------- */
function heroTitle() {
  const h1 = $('#h1');
  if (!h1) return;
  // Same words as the HTML title, in the same order (the <br> counts as a space).
  const copy = h1.cloneNode(true);
  copy.querySelectorAll('br').forEach(br => br.replaceWith(' '));
  const text = copy.textContent.replace(/\s+/g, ' ').trim();
  afterIntro(late => {
    if (late) return; // the original title already played; don't replay it
    h1.classList.remove('sp', 'in');
    h1.classList.add('bt');
    h1.setAttribute('aria-label', text);
    h1.textContent = '';
    createRoot(h1).render(
      <BlurText
        text={text}
        trigger="load"
        delay={110}
        stepDuration={0.9}
        animationFrom={{ filter: 'blur(12px)', opacity: 0, y: 26 }}
        animationTo={[{ filter: 'blur(0px)', opacity: 1, y: 0 }]}
        easing={[0.16, 1, 0.3, 1]}
      />
    );
  });
}

/* ---------- 2. Hero background with LightRays ---------- */
function Rays() {
  const theme = useTheme();
  return (
    <LightRays
      raysOrigin="top-center"
      raysColor={cssVar('--acc') || '#ff5a1f'}
      raysSpeed={0.45}
      lightSpread={0.9}
      rayLength={1.5}
      rayDensity={0.9}
      raySharpness={0.3}
      glow={0.45}
      haze={0.18}
      atmosphere={0}
      intensity={theme === 'dark' ? 0.85 : 1}
      opacity={theme === 'dark' ? 0.6 : 0.62}
      fadeDistance={1}
      followMouse={FINE}
      mouseInfluence={0.06}
      cursorShadow={false}
      clickPulse={false}
      lightMode={theme === 'light'}
      maxDevicePixelRatio={LITE ? 1 : 1.5}
    />
  );
}
function heroRays() {
  const hero = $('.hero');
  if (!hero) return;
  const holder = document.createElement('div');
  holder.className = 'hero-rays';
  holder.setAttribute('aria-hidden', 'true');
  hero.prepend(holder);
  afterIntro(() => createRoot(holder).render(<Rays />));
}

/* ---------- 4a. Numbers with CountUp ---------- */
function counters() {
  $$('.cnt').forEach(el => {
    const to = Number(el.dataset.to) || 0;
    const slot = document.createElement('span');
    slot.className = 'cnt-fx';
    el.replaceWith(slot);
    createRoot(slot).render(<CountUp from={0} to={to} duration={1.6} delay={0.15} />);
  });
}

/* ---------- 4b. Primary button with StarBorder ---------- */
function StarButton({ label, href, icon }) {
  const theme = useTheme();
  return (
    <StarBorder
      as="a"
      href={href}
      className="btn pr mag"
      color={cssVar('--acc') || '#ff5a1f'}
      theme={theme === 'dark' ? 'light' : 'dark'} // the button is dark on the light theme and vice versa
      borderColor="transparent"
      radius={27}
      thickness={1.2}
      duration={6}
      glow={0.5}
      trailLength={0.35}
    >
      {label}
      <span className="sb-ico" dangerouslySetInnerHTML={{ __html: icon }} />
    </StarBorder>
  );
}
function starButton() {
  const old = $('.hero .btn.pr');
  if (!old) return;
  const label = old.textContent.trim();
  const icon = old.querySelector('svg')?.outerHTML || '';
  const slot = document.createElement('span');
  slot.className = 'sb-slot';
  old.replaceWith(slot);
  createRoot(slot).render(<StarButton label={label} href={old.getAttribute('href')} icon={icon} />);

  // The original button had the magnetic hover and the cursor ring; give them back.
  if (!FINE) return;
  const ring = $('.cur-r');
  const wait = new MutationObserver(() => {
    const b = $('a.btn', slot);
    if (!b) return;
    wait.disconnect();
    b.addEventListener('mouseenter', () => ring && ring.classList.add('big'));
    b.addEventListener('mouseleave', () => ring && ring.classList.remove('big'));
    b.addEventListener('mousemove', e => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px,${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
    });
    b.addEventListener('mouseleave', () => {
      b.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1)';
      b.style.transform = '';
      setTimeout(() => (b.style.transition = ''), 600);
    });
  });
  wait.observe(slot, { childList: true, subtree: true });
}

/* ---------- start ---------- */
if (!REDUCED) {
  gsap.registerPlugin(ScrollTrigger);
  const steps = [smoothScroll, sectionReveals, heroTitle, heroRays, counters, starButton];
  for (const step of steps) {
    try {
      step();
    } catch (err) {
      console.error('[fx]', step.name, err);
    }
  }
}
