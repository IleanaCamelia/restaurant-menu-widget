const sections = document.querySelectorAll('.category');
const pills = document.querySelectorAll('.cat-nav .pill');

const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      pills.forEach(p => p.removeAttribute('aria-current'));
      const active = document.querySelector(`.cat-nav .pill[data-target="#${e.target.id}"]`);
      if (active) active.setAttribute('aria-current', 'true');
    }
  });
}, { threshold: 0.4 });

sections.forEach(s => io.observe(s));
pills.forEach(btn => {
  btn.addEventListener('click', e => {
    e.preventDefault();
    document.querySelector(btn.dataset.target).scrollIntoView({ behavior: 'smooth' });
  });
});
