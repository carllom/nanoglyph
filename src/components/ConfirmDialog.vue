<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

// A minimal, dependency-free confirm popup built on the native <dialog>
// element rather than a UI library — this codebase hand-rolls every
// component, and <dialog> already provides focus trapping and ESC-to-close
// for free. `open` is the single source of truth from the parent; every
// path that closes the dialog (Cancel, Confirm, ESC, or a backdrop click)
// emits back to the parent rather than mutating local state, so the parent
// never has to guess why it closed.
const props = defineProps<{
  open: boolean
  title: string
  message: string
  confirmLabel?: string
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const dialogRef = ref<HTMLDialogElement>()
// Set just before a confirm-triggered close(), so the native 'close' event
// that call provokes doesn't also emit 'cancel' — without this, confirming
// would fire both events.
let suppressCancelOnClose = false

// `immediate: true` alone can't cover the "mounted already open" case: it
// runs during setup(), before the template has bound dialogRef to the real
// <dialog> element. onMounted handles that initial case; the watcher
// handles every open/close toggle afterward.
onMounted(() => {
  if (props.open) dialogRef.value?.showModal()
})

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) dialogRef.value?.showModal()
  },
)

function onCancelClick(): void {
  dialogRef.value?.close()
}

function onConfirmClick(): void {
  suppressCancelOnClose = true
  emit('confirm')
  dialogRef.value?.close()
}

// Fires for every close path except a direct emit('confirm'): the Cancel
// button, the ESC key, and (via the backdrop handler below) a click outside
// the dialog's content box.
function onNativeClose(): void {
  if (!suppressCancelOnClose) emit('cancel')
  suppressCancelOnClose = false
}

// <dialog> has no built-in "close on backdrop click" behavior — a click
// lands on the <dialog> element itself only when it's outside the content
// box (the content sits in a child element), so that's the signal to treat
// it as a backdrop click.
function onBackdropClick(event: MouseEvent): void {
  if (event.target === dialogRef.value) dialogRef.value?.close()
}
</script>

<template>
  <dialog
    ref="dialogRef"
    data-testid="confirm-dialog"
    class="confirm-dialog"
    @close="onNativeClose"
    @click="onBackdropClick"
  >
    <div class="confirm-dialog__content">
      <h2 class="confirm-dialog__title">{{ title }}</h2>
      <p class="confirm-dialog__message">{{ message }}</p>
      <div class="confirm-dialog__actions">
        <button type="button" data-testid="confirm-dialog-cancel" @click="onCancelClick">
          Cancel
        </button>
        <button
          type="button"
          data-testid="confirm-dialog-confirm"
          class="confirm-dialog__confirm"
          @click="onConfirmClick"
        >
          {{ confirmLabel ?? 'Confirm' }}
        </button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.confirm-dialog {
  border: 1px solid var(--tile-line);
  border-radius: 6px;
  padding: 0;
  min-width: 280px;
}

.confirm-dialog::backdrop {
  background: rgb(0 0 0 / 40%);
}

.confirm-dialog__content {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}

.confirm-dialog__title {
  margin: 0;
  font-size: 16px;
}

.confirm-dialog__message {
  margin: 0;
}

.confirm-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.confirm-dialog__confirm {
  border-color: var(--accent);
}
</style>
