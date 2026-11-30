import { computed, onMounted, ref } from 'vue'
import { api, formatMoney, type ProductHit, type ServiceTable, type TableCreateSpec } from '../api'

/** 台位管理页共用的数据逻辑；各行业的页面模板与文案各自独立。 */
export function useTableAdmin(scene: 'DINING' | 'CHESS' | 'WELLNESS', withFee: boolean, noun: string) {
  const tables = ref<ServiceTable[]>([])
  const feeProducts = ref<ProductHit[]>([])
  const busy = ref(false)
  const showCreate = ref(false)
  const err = ref('')
  // 批量选择与单桌编辑
  const selected = ref<Set<number>>(new Set())
  const editing = ref<ServiceTable | null>(null)
  const allSelected = computed(() => tables.value.length > 0 && tables.value.every((t) => selected.value.has(t.table_id)))

  function toggleSelect(tableId: number) {
    const next = new Set(selected.value)
    if (next.has(tableId)) next.delete(tableId)
    else next.add(tableId)
    selected.value = next
  }
  function toggleSelectAll() {
    selected.value = allSelected.value ? new Set() : new Set(tables.value.map((t) => t.table_id))
  }

  async function reload() {
    try {
      tables.value = await api.listServiceTables(scene)
      const valid = new Set(tables.value.map((t) => t.table_id))
      selected.value = new Set([...selected.value].filter((id) => valid.has(id)))
      err.value = ''
    } catch (e) {
      err.value = String(e)
    }
  }

  async function loadFees() {
    if (!withFee) return
    try {
      feeProducts.value = await api.lookup('', 200, '房费')
    } catch {
      feeProducts.value = []
    }
  }

  function feeText(t: ServiceTable): string {
    if (!withFee) return '—'
    const fee = feeProducts.value.find((p) => p.sku_id === t.fee_sku_id)
    if (!fee) return '未绑定房费'
    const unit = t.fee_unit === 'HOUR' ? '/小时' : t.fee_unit === 'MINUTE' ? '/分钟' : ''
    return `${fee.spu_name} ¥${formatMoney(fee.price_cents)}${unit}`
  }

  async function createBatch(items: TableCreateSpec[]) {
    if (busy.value) return
    busy.value = true
    try {
      let done = 0
      for (const it of items) {
        try {
          await api.createServiceTable(
            scene, it.code, it.name, it.zone, it.seats,
            it.feeSkuId, it.feeUnit, it.minMinutes, it.roundMinutes
          )
          done++
        } catch (e) {
          err.value = done ? `已创建 ${done}/${items.length}，${it.code} 失败：${String(e)}` : String(e)
          break
        }
      }
      showCreate.value = false
      await reload()
    } finally {
      busy.value = false
    }
  }

  async function update(payload: { tableId: number; name: string; zone: string; seats: number }) {
    if (busy.value) return
    busy.value = true
    try {
      await api.updateServiceTable(payload.tableId, payload.name, payload.zone, payload.seats)
      editing.value = null
      err.value = ''
      await reload()
    } catch (e) {
      err.value = String(e)
    } finally {
      busy.value = false
    }
  }

  /** 删除单个或勾选的多个：占用中的台位逐个跳过并汇总原因，不半途中断。 */
  async function removeMany(list: ServiceTable[]) {
    if (!list.length || busy.value) return
    const removable = list.filter((t) => t.status === 'FREE')
    const skipped = list.length - removable.length
    if (!removable.length) {
      err.value = `选中的${noun}都在使用中，请先清台或结算后再删除`
      return
    }
    const label = removable.length === 1
      ? `删除${noun} ${removable[0]!.code}？`
      : `删除选中的 ${removable.length} 个${noun}？此操作不可撤销`
    if (!window.confirm(label + (skipped ? `\n另有 ${skipped} 个使用中的台位将被跳过。` : ''))) return
    busy.value = true
    try {
      let done = 0
      const failed: string[] = []
      for (const t of removable) {
        try {
          await api.deleteServiceTable(t.table_id)
          done++
        } catch (e) {
          failed.push(`${t.code}: ${String(e)}`)
        }
      }
      selected.value = new Set()
      err.value = failed.length ? `已删除 ${done} 个，失败：${failed.join('；')}` : ''
      await reload()
    } finally {
      busy.value = false
    }
  }

  function remove(t: ServiceTable) { return removeMany([t]) }

  async function clear(t: ServiceTable) {
    if (!window.confirm(`未结算清台 ${t.code}？购物车会丢弃，本操作留审计。`)) return
    busy.value = true
    try {
      await api.closeServiceTable(t.table_id, true)
      err.value = ''
      await reload()
    } catch (e) {
      err.value = String(e)
    } finally {
      busy.value = false
    }
  }

  onMounted(() => {
    void reload()
    void loadFees()
  })

  return {
    tables, feeProducts, busy, showCreate, err, feeText,
    selected, editing, allSelected, toggleSelect, toggleSelectAll,
    createBatch, update, remove, removeMany, clear, reload,
  }
}
