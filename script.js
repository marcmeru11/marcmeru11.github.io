// Portfolio interactions and project rendering.
const burger = document.querySelector('.burger');
const navLinks = document.querySelector('.nav-links');
const header = document.querySelector('header');
const featuredGrid = document.querySelector('.featured-grid');
const projectsGrid = document.querySelector('.projects-grid');
const categoryFilter = document.querySelector('.category-filter');
const featuredTab = document.querySelector('#featured-tab');
const allTab = document.querySelector('#all-tab');
const featuredPanel = document.querySelector('#featured-panel');
const allPanel = document.querySelector('#all-panel');

const modal = document.getElementById('project-modal');
const modalTitle = document.getElementById('modal-title');
const modalCategory = document.getElementById('modal-category');
const modalDesc = document.getElementById('modal-description');
const modalTags = document.getElementById('modal-tags');
const modalGithub = document.getElementById('modal-github');
const modalLink = document.getElementById('modal-link');
const modalClose = document.querySelector('#project-modal .modal-close');
const modalOverlay = document.querySelector('#project-modal .modal-overlay');
const modalDownloads = document.getElementById('modal-downloads');
const modalImageContainer = document.getElementById('modal-image-container');
const modalViewFull = document.getElementById('modal-view-full');
const lightboxModal = document.getElementById('lightbox-modal');
const lightboxImage = document.getElementById('lightbox-image');
const lightboxClose = document.querySelector('#lightbox-modal .modal-close');
const lightboxOverlay = document.querySelector('#lightbox-modal .modal-overlay');

let lastFocusedElement = null;
let projects = [];

const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('aos-animate');
            observer.unobserve(entry.target);
        }
    });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('[data-aos]').forEach(element => observer.observe(element));

function safeExternalUrl(value) {
    if (!value) return '';
    try {
        const url = new URL(value, window.location.href);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

function createProjectCard(project, featured = false) {
    const card = document.createElement('article');
    card.className = 'project-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', 'View project: ' + project.title);
    card.dataset.projectId = project.id;
    card.dataset.category = project.category || '';

    const image = document.createElement('div');
    image.className = 'project-image';
    if (project.image) {
        const img = document.createElement('img');
        img.src = project.image;
        img.alt = project.title + ' project preview';
        img.loading = 'lazy';
        img.decoding = 'async';
        image.append(img);
        const overlay = document.createElement('div');
        overlay.className = 'image-overlay';
        image.append(overlay);
    } else {
        const icon = document.createElement('ion-icon');
        icon.name = project.icon || 'folder-open-outline';
        icon.setAttribute('aria-hidden', 'true');
        image.append(icon);
    }

    const info = document.createElement('div');
    info.className = 'project-info';
    const category = document.createElement('p');
    category.className = 'project-category';
    category.textContent = (project.category || 'PROJECT').split(' ').slice(0, 2).map(item => item.replace(/_/g, ' ')).join(' / ');
    const title = document.createElement('h3');
    title.textContent = project.title;
    const heading = document.createElement('div');
    heading.className = 'project-card-heading';
    const arrow = document.createElement('span');
    arrow.className = 'project-card-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    heading.append(title, arrow);
    let meta = null;
    if (project.downloads) {
        meta = document.createElement('div');
        meta.className = 'project-meta-row';
        const downloads = document.createElement('span');
        downloads.className = 'card-downloads';
        downloads.textContent = '↓ ' + project.downloads + ' ' + (project.downloadsLabel || 'downloads');
        meta.append(downloads);
    }
    const description = document.createElement('p');
    description.textContent = project.desc || '';
    const tags = document.createElement('div');
    tags.className = 'tech-tags';
    (project.tech || []).forEach(technology => {
        const tag = document.createElement('span');
        tag.textContent = technology;
        tags.append(tag);
    });
    if (meta) info.append(category, heading, meta, description, tags);
    else info.append(category, heading, description, tags);
    card.append(image, info);
    if (featured) card.classList.add('featured-card');
    card.addEventListener('click', () => openProjectModal(project));
    card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openProjectModal(project);
        }
    });
    observer.observe(card);
    return card;
}

function renderFilters(items) {
    categoryFilter.replaceChildren();
    const categories = [...new Set(items.flatMap(project => (project.category || '').split(' ').filter(Boolean)))].sort();
    const filters = ['all', ...categories];
    filters.forEach(category => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'filter-btn' + (category === 'all' ? ' active' : '');
        button.dataset.filter = category;
        button.textContent = category === 'all' ? 'All' : category.replace(/_/g, ' ');
        button.setAttribute('aria-pressed', category === 'all' ? 'true' : 'false');
        categoryFilter.append(button);
    });
}

function renderProjects(items) {
    featuredGrid.replaceChildren();
    projectsGrid.replaceChildren();
    const featured = items.filter(project => project.highlighted === true)
        .sort((a, b) => (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) - (b.featuredOrder ?? Number.MAX_SAFE_INTEGER));
    featured.forEach(project => featuredGrid.append(createProjectCard(project, true)));
    items.forEach(project => projectsGrid.append(createProjectCard(project)));
    renderFilters(items);
}

function setProjectTab(tab) {
    const showFeatured = tab === 'featured';
    featuredTab.classList.toggle('active', showFeatured);
    allTab.classList.toggle('active', !showFeatured);
    featuredTab.setAttribute('aria-selected', String(showFeatured));
    allTab.setAttribute('aria-selected', String(!showFeatured));
    featuredPanel.hidden = !showFeatured;
    allPanel.hidden = showFeatured;
    featuredPanel.classList.toggle('active', showFeatured);
    allPanel.classList.toggle('active', !showFeatured);
}

featuredTab.addEventListener('click', () => setProjectTab('featured'));
allTab.addEventListener('click', () => setProjectTab('all'));

categoryFilter.addEventListener('click', event => {
    const button = event.target.closest('.filter-btn');
    if (!button) return;
    categoryFilter.querySelectorAll('.filter-btn').forEach(item => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
    });
    const filter = button.dataset.filter;
    projectsGrid.querySelectorAll('.project-card').forEach(card => {
        const categories = (card.dataset.category || '').split(' ');
        card.hidden = filter !== 'all' && !categories.includes(filter);
    });
});

function openProjectModal(project) {
    lastFocusedElement = document.activeElement;
    modalTitle.textContent = project.title;
    modalCategory.textContent = (project.category || 'PROJECT').split(' ').map(item => item.replace(/_/g, ' ')).join(' / ');
    modalDesc.textContent = project.fullDesc || project.desc || '';
    modalTags.replaceChildren();
    (project.tech || []).forEach(technology => {
        const tag = document.createElement('span');
        tag.textContent = technology;
        modalTags.append(tag);
    });

    const github = safeExternalUrl(project.github);
    const link = safeExternalUrl(project.link);
    modalGithub.hidden = !github;
    modalLink.hidden = !link;
    if (github) modalGithub.href = github;
    else modalGithub.removeAttribute('href');
    if (link) modalLink.href = link;
    else modalLink.removeAttribute('href');

    const hasDownloads = Boolean(project.downloads);
    modalDownloads.hidden = !hasDownloads;
    if (hasDownloads) {
        modalDownloads.style.removeProperty('display');
        modalDownloads.textContent = '↓ ' + project.downloads + ' ' + (project.downloadsLabel || 'downloads');
    } else {
        modalDownloads.textContent = '';
        modalDownloads.style.setProperty('display', 'none', 'important');
    }

    modalImageContainer.replaceChildren();
    if (project.image) {
        const image = document.createElement('img');
        image.src = project.image;
        image.alt = project.title + ' project image';
        modalImageContainer.append(image);
        modalViewFull.hidden = false;
    } else {
        const icon = document.createElement('ion-icon');
        icon.name = project.icon || 'folder-open-outline';
        modalImageContainer.append(icon);
        modalViewFull.hidden = true;
    }

    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    modalClose.focus();
}

function closeProjectModal() {
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (lastFocusedElement) lastFocusedElement.focus();
}

modalClose.addEventListener('click', closeProjectModal);
modalOverlay.addEventListener('click', closeProjectModal);
modalViewFull.addEventListener('click', () => {
    const image = modalImageContainer.querySelector('img');
    if (!image) return;
    lightboxImage.src = image.src;
    lightboxModal.classList.add('active');
    lightboxModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
    lightboxClose.focus();
});
function closeLightbox() {
    lightboxModal.classList.remove('active');
    lightboxModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
}
lightboxClose.addEventListener('click', closeLightbox);
lightboxOverlay.addEventListener('click', closeLightbox);

document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        if (lightboxModal.classList.contains('active')) closeLightbox();
        else if (modal.classList.contains('active')) closeProjectModal();
    }
});

burger.addEventListener('click', () => {
    const expanded = burger.getAttribute('aria-expanded') === 'true';
    burger.setAttribute('aria-expanded', String(!expanded));
    burger.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');
    navLinks.classList.toggle('active', !expanded);
    burger.classList.toggle('open', !expanded);
});
navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    navLinks.classList.remove('active');
    burger.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Open navigation');
}));

window.addEventListener('scroll', () => header.classList.toggle('scrolled', window.scrollY > 50), { passive: true });

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', event => {
        const target = document.querySelector(anchor.getAttribute('href'));
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
});

async function loadProjects() {
    try {
        const response = await fetch('assets/proyects.json');
        if (!response.ok) throw new Error('Unable to load project data');
        projects = await response.json();
        if (!Array.isArray(projects)) throw new Error('Project data must be an array');
        renderProjects(projects);
    } catch (error) {
        console.error('Project loading failed:', error);
        featuredGrid.textContent = 'Projects are temporarily unavailable.';
        projectsGrid.textContent = 'Projects are temporarily unavailable.';
    }
}

window.addEventListener('DOMContentLoaded', loadProjects);
