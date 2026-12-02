/**
 * Application state management composable for Joplin Lite.
 *
 * Encapsulates the centralized reactive state, backend readiness tracking,
 * and asynchronous bridge calls for notebooks, notes, and recent note history
 * across the Vue component hierarchy.
 *
 * @returns {Object} The reactive application state and state-mutation methods.
 */

import { reactive, readonly } from 'vue'

const ALL_NOTEBOOKS_ID = 'all'

const state = reactive({
  notebooks: [],
  notes: [],
  currentNote: null,
  selectedNotebookId: null,
  selectedNoteId: null,
  noteHistory: [],
  isSyncing: false,
})

export function useApplicationStore() {
  // Control backend readiness and automatically trigger data loading
  const setBackendReady = async (isReady) => {
    console.debug(`Enter setBackendReady(${isReady})`)
    if (isReady) {
      try {
        // Automatically load data once the backend is confirmed
        await fetchNotebooks()

        // Set selected notebook from persistent store
        const notebookRes = await window.pywebview.api.get_user_state_value('selectedNotebookId')
        if (notebookRes.success && notebookRes.value !== null) {
          state.selectedNotebookId = notebookRes.value
          await fetchNotes(notebookRes.value)
        }

        // Set selected note from persistent store
        const noteRes = await window.pywebview.api.get_user_state_value('selectedNoteId')
        if (noteRes.success && noteRes.value !== null) {
          state.selectedNoteId = noteRes.value
          await fetchNote(noteRes.value)
        }
      } catch (e) {
        console.warn("Failed to initialize data:", e)
      }  // catch
    }  // if (isReady)
  }  // setBackendReady

  // Fetches notebooks via the pywebview bridge
  const fetchNotebooks = async () => {
    console.debug("Fetching notebooks")
    try {
      state.notebooks = await window.pywebview.api.get_notebooks()
    } catch (error) {
      console.error("Error fetching notebooks:", error)
    }
  }

  // Selects a notebook by ID, saves the preference locally, and fetches its notes.
  // @param {number|string} notebookId - The ID of the notebook, or 'all' for all notes.
  const selectNotebook = async (notebookId) => {
    state.selectedNotebookId = notebookId
    state.selectedNoteId = null
    state.currentNote = null

    // Update persistent storage
    try {
      await window.pywebview.api.save_user_state_value('selectedNotebookId', notebookId)
    } catch (e) {
      console.error("Failed to persist selectedNotebookId to storage:", e)
    }

    await fetchNotes(notebookId)
  }

  // Fetches note list from pywebview bridge
  const fetchNotes = async (notebookId = state.selectedNotebookId) => {
    try {
      console.debug(`Fetching notes for notebook(${notebookId})`)
      const notesObject = await window.pywebview.api.get_notes(notebookId)
      state.notes = notesObject?.items ?? []
    } catch (e) {
      console.error(`Failed to fetch notes for notebook ${notebookId}`, e)
    }
  }

  // Selects a note by ID, saves the preference locally, and fetches its contents.
  // @param {string} noteId - The ID of the note.
  const selectNote = async (noteId) => {
    state.selectedNoteId = noteId

    // Update persistent storage
    try {
      await window.pywebview.api.save_user_state_value('selectedNoteId', noteId)
    } catch (e) {
      console.warn("Failed to persist selectedNoteId to storage:", e)
    }

    await fetchNote(noteId)
  }

  // Fetches note contents from pywebview bridge
  const fetchNote = async (noteId) => {
    if (!noteId) {
      state.currentNote = null
      return
    }
    console.debug(`Fetching note(${noteId})`)
    const noteResponse = await window.pywebview.api.get_note(noteId)
    state.currentNote = noteResponse?.success ? noteResponse.data : null
  }

  // Searches notes via pywebview bridge, replaces state.notes, and selects the first result.
  const searchNotes = async (query, notebookId = state.selectedNotebookId) => {
    try {
      const response = await window.pywebview.api.search_notes(query, notebookId)
      const results = Array.isArray(response)
        ? response
        : (response?.items ?? response?.data ?? [])

      state.notes = results

      if (results.length > 0) {
        await selectNote(results[0].id)
      } else {
        state.selectedNoteId = null
        state.currentNote = null
      }
    } catch (err) {
      console.error('Failed to search notes:', err)
    }
  }

  // Reloads notes for the currently selected notebook
  const reloadCurrentNotebookNotes = async () => {
    await fetchNotes(state.selectedNotebookId)
  }

  // Creates a new note via pywebview API and updates store state.
  const createNote = async () => {
    try {
      const parentId =
        !state.selectedNotebookId || state.selectedNotebookId === ALL_NOTEBOOKS_ID
          ? null
          : state.selectedNotebookId

      const response = await window.pywebview.api.create_note({
        title: 'Untitled Note',
        body: '',
        parent_id: parentId,
      })

      if (response.success && response.data) {
        const newNote = response.data
        state.notes.unshift(newNote)
        await selectNote(newNote.id)
        console.debug(`Created note ${newNote.id}`)
      }
    } catch (err) {
      console.error('Failed to create note:', err)
    }
  }

  // Updates the title of a note in the local store array (for notifying NoteList)
  const updateNoteTitle = (noteId, newTitle) => {
    const note = state.notes.find((n) => n.id === noteId)
    if (note) {
      note.title = newTitle
    }
  }

  // Synchronizes local joplin data/api server with remote store
  const triggerSync = async () => {
    if (state.isSyncing) return

    const res = await window.pywebview.api.trigger_sync()
    if (!res.success) {
      console.error('Failed to start sync:', res.error_data)
      return
    }

    state.isSyncing = true
    state.syncError = null

    const checkStatus = async () => {
      try {
        const statusRes = await window.pywebview.api.get_sync_status()

        if (statusRes.success && !statusRes.data.is_syncing) {
          state.isSyncing = false

          if (statusRes.data.error) {
            state.syncError = statusRes.data.error
            console.error('Sync failed:', statusRes.data.error)
          } else {
            console.debug('Sync completed successfully')
          }
        } else {
          setTimeout(checkStatus, 1500)
        }
      } catch (err) {
        console.error('Error polling sync status:', err)
        state.isSyncing = false
      }
    }

    setTimeout(checkStatus, 1500)
  }

  return {
    state: readonly(state),
    setBackendReady,
    selectNotebook,
    selectNote,
    searchNotes,
    reloadCurrentNotebookNotes,
    createNote,
    updateNoteTitle,
    triggerSync,
  }
}
