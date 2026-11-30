<script setup lang="ts">
import { computed } from 'vue'
import TableCreateDialog from '../components/TableCreateDialog.vue'
import TableEditDialog from '../components/TableEditDialog.vue'
import { useAppContext } from '../composables/useAppContext'
import { useTableAdmin } from '../composables/useTableAdmin'

const { atLeast } = useAppContext()
const {
  tables, feeProducts, busy, showCreate, err, feeText,
  selected, editing, allSelected, toggleSelect, toggleSelectAll,
  createBatch, update, removeMany, clear,
} = useTableAdmin('WELLNESS', true, '服务间')

const chosen = computed(() => tables.value.filter((t) => selected.value.has(t.table_id)))
</script>

<template>
  <main class="main-simple scene-wellness-room">
    <div class="page-head">
      <div class="page-title"><h2>养生服务间管理</h2></div>
      <div class="table-actions">
        <button v-if="atLeast('MANAGER')" class="btn ghost danger-text" :disabled="busy || !chosen.length" @click="removeMany(chosen)">批量删除{{ chosen.length ? `（${chosen.length}）` : '' }}</button>
        <button v-if="atLeast('MANAGER')" class="btn primary" @click="showCreate = true">批量新增</button>
      </div>
    </div>
    <p v-if="err" class="error">{{ err }}</p>
    <div class="card">
      <table class="tbl">
        <thead>
          <tr>
            <th class="check-cell"><input type="checkbox" :checked="allSelected" :disabled="!tables.length" aria-label="全选服务间" @change="toggleSelectAll" /></th>
            <th>编号</th><th>名称</th><th>区域</th><th class="num-cell">床位</th><th>房费项目</th><th>状态</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in tables" :key="t.table_id">
            <td class="check-cell"><input type="checkbox" :checked="selected.has(t.table_id)" :aria-label="`选择 ${t.name}`" @change="toggleSelect(t.table_id)" /></td>
            <td class="mono">{{ t.code }}</td>
            <td>{{ t.name }}<span v-if="t.member_phone" class="muted small">（会员 {{ t.member_phone }}）</span></td>
            <td>{{ t.zone || '未分区' }}</td>
            <td class="num-cell">{{ t.seats }}</td>
            <td class="muted small">{{ feeText(t) }}</td>
            <td><span :class="t.status === 'OCCUPIED' ? 'warning-text' : ''">{{ t.status === 'OCCUPIED' ? '服务中' : '空闲' }}</span></td>
            <td class="row-actions-cell">
              <div class="row-actions">
                <button v-if="t.status === 'OCCUPIED'" class="btn btn-sm" :disabled="busy" @click="clear(t)">清台</button>
                <template v-if="atLeast('MANAGER')">
                  <button class="btn btn-sm ghost" :disabled="busy" @click="editing = t">编辑</button>
                  <button class="btn btn-sm ghost danger-text" :disabled="busy" @click="removeMany([t])">删除</button>
                </template>
              </div>
            </td>
          </tr>
          <tr v-if="!tables.length"><td colspan="8" class="empty">还没有服务间，点击「批量新增」创建</td></tr>
        </tbody>
      </table>
    </div>
    <TableCreateDialog
      :open="showCreate" title="养生服务间" capacity-label="床位" :capacity-default="1"
      :show-fee="true" :fee-products="feeProducts" default-prefix="W"
      @close="showCreate = false" @create="createBatch"
    />
    <TableEditDialog :open="!!editing" :table="editing" capacity-label="床位" @close="editing = null" @save="update" />
  </main>
</template>

<style scoped>
.table-actions { display: flex; gap: var(--space-2); margin-left: auto; }
.check-cell { width: var(--space-8); text-align: center; }
</style>
