
<template>
    <template v-if="isLoading">
        <h1>Loading...</h1>
    </template>

    <template v-else-if="error">
        <section role="alert">
            <h1>{{ error.title }}</h1>
            <p>{{ error.message }}</p>

            <button
                v-if="error.retryable"
                type="button"
                @click="checkEditAccess"
            >
                Retry
            </button>
        </section>
    </template>

    <template v-else>
        <simulator />
    </template>
</template>

<script setup lang="ts">
import simulator from './simulator.vue'
import { onBeforeMount, ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '#/store/authStore'
import { useSimulatorMobileStore } from '#/store/simulatorMobileStore'
import { getToken } from '#/utils/auth'

type AccessError = {
    title: string
    message: string
    retryable: boolean
}

const route = useRoute()
const isLoading = ref(true)
const error = ref<AccessError | null>(null)
let isRedirecting = false

const authStore = useAuthStore()
const simulatorMobileStore = useSimulatorMobileStore()

async function checkEditAccess() {
    isLoading.value = true
    error.value = null

    let response: Response

    try {
        response = await fetch(
            `/api/v1/projects/${window.logixProjectId}/check_edit_access`,
            {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    Authorization: `Token ${getToken('cvt')}`,
                },
            }
        )
    } catch (err) {
        console.error('Failed to check project access:', err)

        error.value = {
            title: 'Connection error',
            message: 'Unable to connect to the server. Please check your internet connection and try again.',
            retryable: true,
        }

        isLoading.value = false
        return
    }

    try {
                if (response.status === 401) {
            isRedirecting = true
            window.location.href = '/users/sign_in'
            return
        }

        if (response.status === 403) {
            error.value = {
                title: 'Access denied',
                message: 'You do not have permission to edit this project.',
                retryable: false,
            }
            return
        }

        if (response.status === 404) {
            error.value = {
                title: 'Project not found',
                message: 'The requested project could not be found.',
                retryable: false,
            }
            return
        }

        if (!response.ok) {
            error.value = {
                title: 'Server error',
                message: 'The server could not process your request. Please try again.',
                retryable: true,
            }
            return
        }

        const data = await response.json()

        if (!data?.data) {
            throw new Error('Invalid project access response')
        }

        authStore.setUserInfo(data.data)
        ;(window as any).isUserLoggedIn = true
    } catch (err) {
        console.error('Failed to process project access response:', err)

        error.value = {
            title: 'Server error',
            message: 'We received an invalid response from the server. Please try again.',
            retryable: true,
        }
        } finally {
        if (!isRedirecting) {
            isLoading.value = false
        }
    }
}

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
    const windowLogixProjectId = (window as any).logixProjectId

    if (windowLogixProjectId && windowLogixProjectId !== '0') {
        ;(window as any).logixProjectId = windowLogixProjectId
        checkEditAccess()
    } else if (route.params.projectId) {
        ;(window as any).logixProjectId = route.params.projectId
        checkEditAccess()
    } else {
        getLoginData()
        isLoading.value = false
    }
})

onMounted(() => {
    window.addEventListener('resize', checkShowSidebar)
})

function checkShowSidebar() {
    simulatorMobileStore.showMobileView =
        window.innerWidth < simulatorMobileStore.minWidthToShowMobile
}

</script>
