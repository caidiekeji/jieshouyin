<script setup lang="ts">
/** 单桌台编辑弹窗：只改名称/区域/座位，编码与状态只读（与后端 update_table 一致）。 */
import { ref, watch } from 'vue'
import type { ServiceTable } from '../api'
import UiModal from './UiModal.vue'
import UiButton from './UiButton.vue'

const props = defineProps<{ open: boolean; table: ServiceTable | null; capacityLabel?: string }>()
const emit = defineEmits<{
  close: []
  save: [payload: { tableId: number; name: string; zone: string; seats: number }]
}>()

const name = ref('')
const zone = ref('')
const seats = ref(1)

watch(
  () => [props.open, props.table] as const,
  ([open, table]) => {
    if (!open || !table) return
    name.value = table.name
    zone.value = table.zone || ''
    seats.value = table.seats
  },
  { immediate: true }
)

function submit() {
  if (!props.table) return
  emit('save', {
    tableId: props.table.table_id,
    name: name.value.trim(),
    zone: zone.value.trim(),
    seats: Math.min(50, Math.max(1, Math.floor(seats.value) || 1)),
  })
}
</script>

<template>
  <UiModal :open="open" :title="`编辑 ${table?.code || '台位'}`" size="sm" @close="emit('close')">
    <div class="te-grid">
      <label class="field-label">名称
        <input v-model="name" class="input" maxlength="20" placeholder="台位名称" />
      </label>
      <label class="field-label">区域
        <input v-model="zone" class="input" maxlength="12" placeholder="未分区" />
      </label>
      <label class="field-label">{{ capacityLabel || '座位' }}
        <input v-model.number="seats" class="input" type="number" min="1" max="50" />
      </label>
      <p class="muted small">编号与状态不可修改；占用中的台位也可以改显示信息。</p>
    </div>
    <template #actions>
      <UiButton variant="ghost" @click="emit('close')">取消</UiButton>
      <UiButton variant="primary" :disabled="!name.trim()" @click="submit">保存修改</UiButton>
    </template>
  </UiModal>
</template>

<style scoped>
.te-grid { display: grid; gap: var(--space-3); }
.te-grid .input { width: 100%; height: var(--control-height-form); }
.te-grid p { margin: 0; }
</style>
