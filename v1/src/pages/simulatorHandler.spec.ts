import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'

const mocks = vi.hoisted(() => ({
    setUserInfo: vi.fn(),
    route: {
        params: { projectId: '123' },
    },
}))

vi.mock('vue-router', () => ({
    useRoute: () => mocks.route,
}))

vi.mock('./simulator.vue', () => ({
    default: { template: '<div>Simulator Loaded</div>' },
}))

vi.mock('#/store/authStore', () => ({
    useAuthStore: () => ({
        setUserInfo: mocks.setUserInfo,
    }),
}))

vi.mock('#/store/simulatorMobileStore', () => ({
    useSimulatorMobileStore: () => ({
        showMobileView: false,
        minWidthToShowMobile: 768,
    }),
}))

vi.mock('#/utils/auth', () => ({
    getToken: () => 'test-token',
}))

import SimulatorHandler from './simulatorHandler.vue'

async function settlePromises() {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
    await nextTick()
}

function mockResponse(status: number, data = {}) {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: vi.fn().mockResolvedValue(data),
    }
}

beforeEach(() => {
    window.logixProjectId = 0
    mocks.setUserInfo.mockClear()
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

describe('SimulatorHandler V1 access handling', () => {
    it('shows connection error when network request fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(
            new Error('Network error')
        ))

        const wrapper = mount(SimulatorHandler)
        await settlePromises()

        expect(wrapper.text()).toContain('Connection error')
        expect(wrapper.text()).toContain('Retry')

        wrapper.unmount()
    })

    it('shows access denied for HTTP 403', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
            mockResponse(403)
        ))

        const wrapper = mount(SimulatorHandler)
        await settlePromises()

        expect(wrapper.text()).toContain('Access denied')
        expect(wrapper.text()).not.toContain('Retry')

        wrapper.unmount()
    })

    it('shows project not found for HTTP 404', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
            mockResponse(404)
        ))

        const wrapper = mount(SimulatorHandler)
        await settlePromises()

        expect(wrapper.text()).toContain('Project not found')

        wrapper.unmount()
    })

    it('shows server error for HTTP 500', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
            mockResponse(500)
        ))

        const wrapper = mount(SimulatorHandler)
        await settlePromises()

        expect(wrapper.text()).toContain('Server error')
        expect(wrapper.text()).toContain('Retry')

        wrapper.unmount()
    })

    it('redirects to login for HTTP 401', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
            mockResponse(401)
        ))

        const wrapper = mount(SimulatorHandler)
        await settlePromises()

        expect(window.location.href).toBe('/users/sign_in')
        expect(wrapper.text()).toContain('Loading...')
        expect(wrapper.text()).not.toContain('Simulator Loaded')

        wrapper.unmount()
    })

    it('loads simulator when access is granted', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
            mockResponse(200, {
                data: {
                    id: '123',
                    attributes: {
                        name: 'Test User',
                    },
                },
            })
        ))

        const wrapper = mount(SimulatorHandler)
        await settlePromises()

        expect(wrapper.text()).toContain('Simulator Loaded')
        expect(mocks.setUserInfo).toHaveBeenCalled()

        wrapper.unmount()
    })

    it('allows retry after network failure', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})

        const fetchMock = vi.fn()
            .mockRejectedValueOnce(new Error('Network error'))
            .mockResolvedValueOnce(
                mockResponse(200, {
                    data: {
                        id: '123',
                        attributes: { name: 'Test User' },
                    },
                })
            )

        vi.stubGlobal('fetch', fetchMock)

        const wrapper = mount(SimulatorHandler)
        await settlePromises()

        expect(wrapper.text()).toContain('Connection error')

        await wrapper.get('button').trigger('click')
        await settlePromises()

        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(wrapper.text()).toContain('Simulator Loaded')

        wrapper.unmount()
    })
})
