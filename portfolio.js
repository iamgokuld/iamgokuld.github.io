const filterGroup = document.querySelector('.filters');
const projects = [...document.querySelectorAll('.project[data-category]')];
const filterStatus = document.querySelector('#filter-status');
if (filterGroup && projects.length) {
  filterGroup.hidden = false;
  filterGroup.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    const selected = button.dataset.filter;
    filterGroup.querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    let visible = 0;
    projects.forEach((project) => {
      project.hidden = selected !== 'all' && project.dataset.category !== selected;
      if (!project.hidden) visible++;
    });
    filterStatus.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'} shown.`;
  });
}
