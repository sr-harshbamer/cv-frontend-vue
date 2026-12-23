<template>
    <template v-if="isLoading">
        <h1>Loading...</h1>
    </template>
    <template v-else-if="!isLoading && !hasAccess">
        <h1>403</h1>
    </template>
    <template v-else-if="!isLoading && hasAccess">
        <simulator />
    </template>
</template>

<script setup lang="ts">
import simulator from './simulator.vue'
import { onBeforeMount, ref, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '#/store/authStore'
import { useSimulatorMobileStore } from '#/store/simulatorMobileStore'
import { getToken } from '#/utils/auth'

const route = useRoute()
const hasAccess = ref(true)
const isLoading = ref(true)
const authStore = useAuthStore()
const simulatorMobileStore = useSimulatorMobileStore()

// Check if user has edit access to the project
async function checkEditAccess() {
    try {
        const res = await fetch(
            `/api/v1/projects/${window.logixProjectId}/check_edit_access`,
            {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    Authorization: `Token ${getToken('cvt')}`,
                },
            }
        )

        if (res.ok) {
            const data = await res.json()
            authStore.setUserInfo(data.data)
            ;(window as any).isUserLoggedIn = true
        } else if (res.status === 401) {
            window.location.href = '/users/sign_in'
        } else {
            hasAccess.value = false
        }
    } catch (err) {
        console.error('Failed to check project access:', err)
        hasAccess.value = false
    } finally {
        isLoading.value = false
    }
}

// Get logged-in user information when blank simulator is opened
async function getLoginData() {
    try {
        const response = await fetch('/api/v1/me', {
            method: 'GET',
            headers: {
                Accept: 'application/json',
                Authorization: `Token ${getToken('cvt')}`,
            },
        })

        if (response.ok) {
            const data = await response.json()
            authStore.setUserInfo(data.data)
            ;(window as any).isUserLoggedIn = true
        } else if (response.status === 401) {
            ;(window as any).isUserLoggedIn = false
        }
    } catch (err) {
        console.error(err)
    }
}

onBeforeMount(() => {
    // Prioritize logixProjectId from window
    const windowLogixProjectId = (window as any).logixProjectId

    if (windowLogixProjectId && windowLogixProjectId !== '0') {
        ;(window as any).logixProjectId = windowLogixProjectId
        checkEditAccess()
    } else if (route.params.projectId) {
        ;(window as any).logixProjectId = route.params.projectId
        checkEditAccess()
    } else {
        // If projectId is not defined, open blank simulator
        getLoginData()
        isLoading.value = false
    }
})

onMounted(() => {
    checkShowSidebar()
    window.addEventListener('resize', checkShowSidebar)
})

onBeforeUnmount(() => {
    window.removeEventListener('resize', checkShowSidebar)
})

function checkShowSidebar() {
    simulatorMobileStore.showMobileView =
        window.innerWidth < simulatorMobileStore.minWidthToShowMobile
}
</script>