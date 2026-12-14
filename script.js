(() => {
  'use strict';

  const STORAGE_KEY = 'notas_rapidas_items_v1';
  const TAG_LABELS = {
    normal: 'Normal',
    importante: 'Importante',
    urgente: 'Urgente',
  };

  const form = document.getElementById('note-form');
  const input = document.getElementById('note-input');
  const searchInput = document.getElementById('search-input');
  const notesList = document.getElementById('notes-list');
  const emptyState = document.getElementById('empty-state');
  const footer = document.getElementById('app-footer');
  const itemsCounter = document.getElementById('items-counter');
  const filtersContainer = document.querySelector('.filters');
  const clearCompletedBtn = document.getElementById('clear-completed');

  let items = loadItems();
  let currentFilter = 'all';
  let searchQuery = '';

  function sanitizeTag(tag) {
    return Object.prototype.hasOwnProperty.call(TAG_LABELS, tag) ? tag : 'normal';
  }

  function getSelectedTag() {
    const selected = form.querySelector('input[name="note-tag"]:checked');
    return selected ? sanitizeTag(selected.value) : 'normal';
  }

  function resetSelectedTag() {
    const defaultOption = form.querySelector('input[name="note-tag"][value="normal"]');
    if (defaultOption) {
      defaultOption.checked = true;
    }
  }

  function normalizeText(value) {
    return value
      .toLocaleLowerCase('es')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function loadItems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item) =>
            item &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.text === 'string'
        )
        .map((item) => ({
          id: item.id,
          text: item.text,
          completed: Boolean(item.completed),
          tag: sanitizeTag(item.tag),
          createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        }));
    } catch {
      return [];
    }
  }

  function saveItems() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignorar errores de almacenamiento (por ejemplo, modo privado o cuota llena)
    }
  }

  function addItem(rawText, rawTag) {
    const text = rawText.trim();
    if (!text) {
      input.focus();
      return;
    }

    const newItem = {
      id: generateId(),
      text,
      completed: false,
      tag: sanitizeTag(rawTag),
      createdAt: Date.now(),
    };

    items.unshift(newItem);

    if (currentFilter === 'completed') {
      currentFilter = 'all';
    }

    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery && !normalizeText(text).includes(normalizeText(trimmedQuery))) {
      searchQuery = '';
      searchInput.value = '';
    }

    saveItems();
    input.value = '';
    resetSelectedTag();
    input.focus();
    render();
  }

  function toggleItem(id) {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    target.completed = !target.completed;
    saveItems();
    render();
  }

  function deleteItem(id) {
    const nextItems = items.filter((item) => item.id !== id);
    if (nextItems.length === items.length) return;
    items = nextItems;
    saveItems();
    render();
  }

  function clearCompleted() {
    const nextItems = items.filter((item) => !item.completed);
    if (nextItems.length === items.length) return;
    items = nextItems;
    saveItems();
    render();
  }

  function getFilteredItems() {
    let filtered = items;

    if (currentFilter === 'pending') {
      filtered = filtered.filter((item) => !item.completed);
    } else if (currentFilter === 'completed') {
      filtered = filtered.filter((item) => item.completed);
    }

    const normalizedQuery = normalizeText(searchQuery.trim());
    if (normalizedQuery) {
      filtered = filtered.filter((item) => normalizeText(item.text).includes(normalizedQuery));
    }

    return filtered;
  }

  function getEmptyMessage() {
    if (items.length === 0) {
      return 'No hay notas ni pendientes todavía.';
    }
    if (searchQuery.trim() !== '') {
      if (currentFilter === 'pending') {
        return 'No se encontraron pendientes que coincidan con tu búsqueda.';
      }
      if (currentFilter === 'completed') {
        return 'No se encontraron notas completadas que coincidan con tu búsqueda.';
      }
      return 'No se encontraron notas que coincidan con tu búsqueda.';
    }
    if (currentFilter === 'pending') {
      return 'No hay pendientes.';
    }
    if (currentFilter === 'completed') {
      return 'No hay elementos completados.';
    }
    return 'No hay notas ni pendientes todavía.';
  }

  function formatCounter(pendingCount) {
    if (pendingCount === 0) return 'Todo completado';
    if (pendingCount === 1) return '1 pendiente';
    return `${pendingCount} pendientes`;
  }

  function createNoteElement(item) {
    const tag = sanitizeTag(item.tag);

    const li = document.createElement('li');
    li.className = item.completed ? `note-item tag-${tag} is-completed` : `note-item tag-${tag}`;
    li.dataset.id = item.id;

    const checkboxId = `note-${item.id}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'note-checkbox';
    checkbox.id = checkboxId;
    checkbox.checked = item.completed;
    checkbox.setAttribute(
      'aria-label',
      item.completed
        ? `Marcar "${item.text}" como pendiente`
        : `Marcar "${item.text}" como completada`
    );

    const content = document.createElement('div');
    content.className = 'note-content';

    const label = document.createElement('label');
    label.className = 'note-text';
    label.htmlFor = checkboxId;
    label.textContent = item.text;

    const tagBadge = document.createElement('span');
    tagBadge.className = 'note-tag';

    const tagDot = document.createElement('span');
    tagDot.className = `tag-dot tag-dot--${tag}`;
    tagDot.setAttribute('aria-hidden', 'true');

    tagBadge.append(tagDot, document.createTextNode(TAG_LABELS[tag]));
    content.append(label, tagBadge);

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-delete';
    deleteBtn.textContent = '×';
    deleteBtn.setAttribute('aria-label', `Eliminar "${item.text}"`);
    deleteBtn.title = 'Eliminar';

    li.append(checkbox, content, deleteBtn);
    return li;
  }

  function render() {
    const filteredItems = getFilteredItems();
    const fragment = document.createDocumentFragment();

    for (const item of filteredItems) {
      fragment.appendChild(createNoteElement(item));
    }

    notesList.replaceChildren(fragment);

    const isFilteredEmpty = filteredItems.length === 0;
    emptyState.hidden = !isFilteredEmpty;
    if (isFilteredEmpty) {
      emptyState.textContent = getEmptyMessage();
    }

    const totalCount = items.length;
    const completedCount = items.filter((item) => item.completed).length;
    const pendingCount = totalCount - completedCount;

    footer.hidden = totalCount === 0;
    itemsCounter.textContent = formatCounter(pendingCount);
    clearCompletedBtn.hidden = completedCount === 0;

    const filterButtons = filtersContainer.querySelectorAll('.filter-btn');
    for (const btn of filterButtons) {
      const isActive = btn.dataset.filter === currentFilter;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    addItem(input.value, getSelectedTag());
  });

  notesList.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.classList.contains('note-checkbox')) {
      return;
    }
    const itemEl = target.closest('.note-item');
    if (itemEl && itemEl.dataset.id) {
      toggleItem(itemEl.dataset.id);
    }
  });

  notesList.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const deleteBtn = target.closest('.btn-delete');
    if (!deleteBtn) return;
    const itemEl = deleteBtn.closest('.note-item');
    if (itemEl && itemEl.dataset.id) {
      deleteItem(itemEl.dataset.id);
    }
  });

  filtersContainer.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const btn = target.closest('.filter-btn');
    if (!btn) return;
    const nextFilter = btn.dataset.filter;
    if (nextFilter === 'all' || nextFilter === 'pending' || nextFilter === 'completed') {
      currentFilter = nextFilter;
      render();
    }
  });

  clearCompletedBtn.addEventListener('click', clearCompleted);

  searchInput.addEventListener('input', (event) => {
    searchQuery = event.target.value;
    render();
  });

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      items = loadItems();
      render();
    }
  });

  render();
})();
