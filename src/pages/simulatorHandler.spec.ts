
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'

const mockRoute = {
    params: { projectId: '123' },
}

const mockSetUserInfo = vi.fn()

vi.mock('vue-router', () => ({
    useRoute: () => mockRoute,
}))

vi.mock('./simulator.vue', () => ({
    default: { template: '<div>Simulator</div>' },
}))

vi.mock('#/store/authStore', () => ({
    useAuthStore: () => ({
        setUserInfo: mockSetUserInfo,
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

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    mockSetUserInfo.mockClear()
})

describe('SimulatorHandler access handling', () => {
    it('shows access denied when network request fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})

        vi.stubGlobal(
            'fetch',
            vi.fn().mockRejectedValue(new Error('Network error'))
        )

        const wrapper = mount(SimulatorHandler)

        await settlePromises()

        expect(wrapper.text()).not.toContain('Loading...')
        expect(wrapper.text()).toContain('403')

        wrapper.unmount()
    })

    it.each([403, 404, 500])(
        'shows access denied for HTTP %i',
        async (status) => {
            vi.stubGlobal(
                'fetch',
                vi.fn().mockResolvedValue({
                    ok: false,
                    status,
                })
            )

            const wrapper = mount(SimulatorHandler)

            await settlePromises()

            expect(wrapper.text()).not.toContain('Loading...')
            expect(wrapper.text()).toContain('403')

            wrapper.unmount()
        }
    )

    it('loads simulator when access is granted', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: vi.fn().mockResolvedValue({
                    data: {
                        id: '1',
                        attributes: {
                            name: 'Test User',
                        },
                    },
                }),
            })
        )

        const wrapper = mount(SimulatorHandler)

        await settlePromises()

        expect(wrapper.text()).toContain('Simulator')
        expect(wrapper.text()).not.toContain('Loading...')

        expect(mockSetUserInfo).toHaveBeenCalled()

        wrapper.unmount()
    })
})
