/* ===== Glow Bliss — main JS ===== */

// ---- Nav scroll state ----
const nav = document.querySelector('.nav');
window.addEventListener('scroll', () => {
  nav && nav.classList.toggle('scrolled', window.scrollY > 30);
});

// ---- Mobile menu ----
const hb = document.getElementById('hamburger');
const mm = document.getElementById('mobileMenu');
if (hb && mm) {
  hb.addEventListener('click', () => mm.classList.toggle('open'));
  mm.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mm.classList.remove('open')));
}

// ---- Reveal on scroll ----
const io = new IntersectionObserver((entries) => {
  entries.forEach((e, i) => {
    if (e.isIntersecting) {
      e.target.style.transitionDelay = (Math.min(i, 6) * 55) + 'ms';
      e.target.classList.add('in');
      io.unobserve(e.target);
    }
  });
}, { threshold: 0.10 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// ---- Year ----
const yr = document.getElementById('year');
if (yr) yr.textContent = new Date().getFullYear();

// ---- Old theme choice: the site now has one fixed look ----
try { localStorage.removeItem('gb_theme'); } catch (e) {}
