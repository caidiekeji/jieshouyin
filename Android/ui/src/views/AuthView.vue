<script setup lang="ts">
import { computed } from 'vue'
import Icon from '../components/Icon.vue'
import SetupSteps from '../components/SetupSteps.vue'
import { useAppContext } from '../composables/useAppContext'
const ctx = useAppContext()
const {
  ICON_SIZE, view, onboarding, authStep, needAdmin, storeProfile, industries,
  pendingIndustry, storeNameDraft, activateToken, activateError,
  adminUser, adminPass,
  loginUser, loginPass, loginError, needsActivation, authBusy,
  finishIndustrySetup, submitActivateOnline, openOfficialSite, enterTrial,
  submitAdmin, submitLogin,
} = ctx

// 选中的行业：瓦片只放名称与单位，行业描述（16~32 字长短悬殊）收到下方说明条，
// 避免六张瓦片因描述长度不同而高矮不齐
const pickedIndustry = computed(
  () => industries.value.find((i) => i.id === pendingIndustry.value) || null,
)
</script>

<template>
    <!-- 启动中：品牌标识 + 进度，与后续三屏同一套比例尺 -->
    <div v-if="view === 'boot'" class="center-screen">
      <div class="auth-head auth-head--plain">
        <span class="auth-logo-plate">
          <img src="/logo.png" class="auth-logo" alt="贝来" />
        </span>
        <div class="auth-head-text">
          <span class="auth-product">贝来收银</span>
          <h1 class="auth-title">正在初始化</h1>
        </div>
      </div>
      <div class="spinner"></div>
      <p class="muted small">正在初始化系统…</p>
    </div>

    <!-- 行业选择与门店设置（首次启动第 3 步） -->
    <div v-else-if="view === 'industry'" class="center-screen">
      <div class="auth-card">
        <header class="auth-head">
          <span class="auth-logo-plate">
            <img src="/logo.png" class="auth-logo" alt="贝来" />
          </span>
          <div class="auth-head-text">
            <span class="auth-product">贝来收银</span>
            <h1 class="auth-title">选择经营行业</h1>
          </div>
        </header>
        <SetupSteps v-if="onboarding" :step="authStep" />
        <div class="industry-list">
          <button
            v-for="ind in industries"
            :key="ind.id"
            :class="['industry-item', { active: pendingIndustry === ind.id }]"
            :aria-pressed="pendingIndustry === ind.id"
            @click="pendingIndustry = ind.id"
          >
            <span class="industry-name">{{ ind.name }}</span>
            <span class="industry-unit">单位 {{ ind.default_unit }}</span>
          </button>
        </div>
        <p v-if="pickedIndustry" class="auth-context">
          <strong>{{ pickedIndustry.name }}</strong>
          <span>{{ pickedIndustry.description }}</span>
        </p>
        <label class="field">
          <span class="field-label">店名</span>
          <input v-model="storeNameDraft" class="input" placeholder="如 城南生活超市" maxlength="30" />
        </label>
        <button class="btn primary auth-cta" :disabled="authBusy" @click="finishIndustrySetup">
          <span v-if="authBusy" class="btn-spinner" role="status" aria-label="保存中"></span>
          {{ authBusy ? '保存中…' : needsActivation ? '下一步：激活设备' : '进入收银' }}
        </button>
      </div>
    </div>

    <!-- 激活（首次启动第 4 步）：一个激活码输入框 + 主按钮 + 两个次级入口 -->
    <div v-else-if="view === 'activate'" class="center-screen">
      <div class="auth-card">
        <header class="auth-head">
          <span class="auth-logo-plate">
            <img src="/logo.png" class="auth-logo" alt="贝来" />
          </span>
          <div class="auth-head-text">
            <span class="auth-product">贝来收银</span>
            <h1 class="auth-title">激活设备</h1>
          </div>
        </header>
        <SetupSteps v-if="onboarding" :step="authStep" />
        <p v-if="storeProfile?.industry_name" class="auth-context">
          <span>当前行业</span>
          <strong>{{ storeProfile.industry_name }}</strong>
        </p>
        <label class="field">
          <span class="field-label">激活码</span>
          <input
            v-model="activateToken"
            class="input mono"
            placeholder="输入激活码后回车激活"
            autocapitalize="characters"
            @keyup.enter="submitActivateOnline"
          />
        </label>
        <p v-if="activateError" class="form-error"><Icon name="alert" :size="ICON_SIZE.sm" />{{ activateError }}</p>
        <button class="btn primary auth-cta" :disabled="authBusy" @click="submitActivateOnline">
          <span v-if="authBusy" class="btn-spinner" role="status" aria-label="激活中"></span>
          {{ authBusy ? '激活中…' : '激活设备' }}
        </button>
        <div class="auth-secondary">
          <button class="btn" @click="enterTrial">试用15天</button>
          <button class="btn" @click="openOfficialSite">免费获取激活码</button>
        </div>
        <button class="link setup-back" @click="view = 'industry'">返回上一步，重新选择行业</button>
      </div>
    </div>

    <!-- 登录：首次显示「设置管理员账号」，建号后回到登录页 -->
    <div v-else-if="view === 'login'" class="center-screen">
      <div class="auth-card">
        <header class="auth-head">
          <span class="auth-logo-plate">
            <img src="/logo.png" class="auth-logo" alt="贝来" />
          </span>
          <div class="auth-head-text">
            <span class="auth-product">贝来收银</span>
            <h1 class="auth-title">{{ needAdmin ? '设置管理员账号' : onboarding ? '登录' : '欢迎回来' }}</h1>
          </div>
        </header>
        <SetupSteps v-if="onboarding" :step="authStep" />
        <template v-if="needAdmin">
          <label class="field">
            <span class="field-label">用户名</span>
            <input v-model="adminUser" class="input" placeholder="默认 admin" @keyup.enter="submitAdmin" />
          </label>
          <label class="field">
            <span class="field-label">密码</span>
            <input v-model="adminPass" type="password" class="input" placeholder="至少 8 位，含字母和数字" @keyup.enter="submitAdmin" />
          </label>
          <p v-if="loginError" class="form-error"><Icon name="alert" :size="ICON_SIZE.sm" />{{ loginError }}</p>
          <button class="btn primary auth-cta" :disabled="authBusy" @click="submitAdmin">
            <span v-if="authBusy" class="btn-spinner" role="status" aria-label="创建中"></span>
            {{ authBusy ? '创建中…' : '创建管理员账号' }}
          </button>
        </template>
        <template v-else>
          <label class="field">
            <span class="field-label">用户名</span>
            <input v-model="loginUser" class="input" placeholder="用户名" @keyup.enter="submitLogin" />
          </label>
          <label class="field">
            <span class="field-label">密码</span>
            <input v-model="loginPass" type="password" class="input" placeholder="密码" @keyup.enter="submitLogin" />
          </label>
          <p v-if="loginError" class="form-error"><Icon name="alert" :size="ICON_SIZE.sm" />{{ loginError }}</p>
          <button class="btn primary auth-cta" :disabled="authBusy" @click="submitLogin">
            <span v-if="authBusy" class="btn-spinner" role="status" aria-label="登录中"></span>
            {{ authBusy ? '登录中…' : '登录' }}
          </button>
        </template>
      </div>
    </div>
</template>
