<template>
  <div class="pane">
    <div class="header-container">
      <h3>Notes</h3>
      <button class="new-note-btn" @click="handleCreateNote" title="New Note (Ctrl+N)">
        +
      </button>
    </div>

    <div class="search-container">
      <input
        ref="searchInputRef"
        v-model="searchQuery"
        type="text"
        class="search-input"
        placeholder="Search..."
        aria-label="Search notes"
        @keydown.enter.prevent="submitSearch"
        @keydown.esc.prevent="clearSearch"
      />
      <button
        type="button"
        class="search-action-btn"
        :title="isSearchActive ? 'Clear search (Esc)' : 'Search (Enter)'"
        :aria-label="isSearchActive ? 'Clear search' : 'Search'"
        @click="handleActionClick"
      >
        <!-- Magnifying glass icon -->
        <svg
          v-if="!isSearchActive"
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>

        <!-- Clear (X) icon -->
        <svg
          v-else
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>

    <ul>
      <li
        v-for="note in state.notes"
        :key="note.id"
        @click="handleNoteClick(note.id)"
        :class="{ active: state.selectedNoteId === note.id }"
      >
        <span class="note-title">{{ note.title || 'Untitled' }}</span>
        <hr />
      </li>
    </ul>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useApplicationStore } from '../composables/useApplicationStore.js'

const {
  state,
  selectNote,
  createNote,
  searchNotes,
  reloadCurrentNotebookNotes,
} = useApplicationStore()

const searchQuery = ref('')
const isSearchActive = ref(false)
const searchInputRef = ref(null)

const submitSearch = async () => {
  const trimmed = searchQuery.value.trim()

  if (!trimmed) {
    if (isSearchActive.value) {
      await clearSearch()
    }
    return
  }

  isSearchActive.value = true
  await searchNotes(trimmed, state.selectedNotebookId)
}

const clearSearch = async () => {
  const wasActive = isSearchActive.value
  searchQuery.value = ''
  isSearchActive.value = false

  if (wasActive) {
    await reloadCurrentNotebookNotes()
  }
}

const handleActionClick = async () => {
  if (isSearchActive.value) {
    await clearSearch()
  } else {
    await submitSearch()
  }
}

const handleCreateNote = async () => {
  if (isSearchActive.value) {
    searchQuery.value = ''
    isSearchActive.value = false
  }
  await createNote()
}

const handleNoteClick = (id) => {
  if (id !== state.selectedNoteId) {
    console.debug(`Selected note ${id}`)
    selectNote(id)
  }
}

// Reset search UI when the user switches notebooks in the sidebar
watch(
  () => state.selectedNotebookId,
  () => {
    if (isSearchActive.value || searchQuery.value) {
      searchQuery.value = ''
      isSearchActive.value = false
    }
  }
)

// Keyboard shortcut listener for Ctrl+N / Cmd+N
const handleKeyDown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
    e.preventDefault()
    handleCreateNote()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<style scoped>
.pane {
  padding: 16px;
}

.header-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

h3 {
  margin: 0;
  font-size: 14px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #858585;
}

.new-note-btn {
  background: transparent;
  border: 1px solid #444;
  color: #ccc;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

.new-note-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border-color: #6a9955;
}

.search-container {
  display: flex;
  align-items: center;
  border: 1px solid #444;
  border-radius: 4px;
  background-color: rgba(255, 255, 255, 0.04);
  margin-bottom: 12px;
  overflow: hidden;
}

.search-container:focus-within {
  border-color: #7c4dff;
}

.search-input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: none;
  color: inherit;
  font-size: 11pt;
  padding: 6px 8px;
  outline: none;
}

.search-input::placeholder {
  color: #858585;
}

.search-action-btn {
  background: transparent;
  border: none;
  color: #aaa;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
}

.search-action-btn:hover {
  color: #fff;
  background-color: rgba(255, 255, 255, 0.08);
}

ul {
  list-style-type: none;
  padding-left: 0;
  margin: 0;
}

li {
  cursor: pointer;
  padding-left: 8px;
  padding-top: 8px;
  font-size: 11pt;
}

/* Active state with Joplin-style blue background */
li.active > span {
  background-color: #094771;
  color: #ffffff;
}

/* Ensure the list item constrains its children */
ul li {
  overflow: hidden;
}

/* Even rows: slight lift against #201A28 background */
li:nth-child(even) {
  background-color: rgba(255, 255, 255, 0.035);
}

/* Odd rows: blends seamlessly into the column background */
li:nth-child(odd) {
  background-color: transparent;
}

/* Hover state using global theme primary accent */
li:hover {
  background-color: rgba(124, 77, 255, 0.15);
}

.note-title {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  padding: 0;
  padding-left: 6px;
  padding-top: 8px;
}

hr {
  margin: 0;
}
</style>
