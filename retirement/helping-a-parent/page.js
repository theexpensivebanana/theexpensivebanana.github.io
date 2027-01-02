/* Life After Work pages: prints, and shows the answer for the benefit chosen. Stores and sends nothing. */
document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));
document.querySelectorAll('.check-which input').forEach((r) => r.addEventListener('change', () => document.querySelectorAll('.which-out>div').forEach((d) => { d.hidden = d.dataset.w !== r.value; })));
