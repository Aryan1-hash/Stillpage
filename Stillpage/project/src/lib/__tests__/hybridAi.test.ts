import { afterEach, describe, expect, it, vi } from 'vitest'
import { deviceSignalsCrisis, initializeDeviceModel, reflectLocally } from '../hybridAi'

vi.mock('../firebase', () => ({
  hasFirebase: false,
  getCloudApp: () => { throw new Error('Cloud must not be used in this test.') },
  getLocalInferenceApp: () => { throw new Error('Firebase configuration is absent.') },
}))

afterEach(() => vi.unstubAllGlobals())

describe('Chrome Prompt API without Firebase configuration', () => {
  it('waits for an explicit download action and uses local rules beforehand', async () => {
    const create = vi.fn()
    const progress = vi.fn()
    const destroy = vi.fn()
    create.mockResolvedValue({ destroy })
    vi.stubGlobal('window', { LanguageModel: { availability: async () => 'downloadable', create } })

    await expect(reflectLocally('Private note', 'Built-in reflection')).resolves.toEqual({
      text: 'Built-in reflection', route: 'local_rules',
    })
    expect(create).not.toHaveBeenCalled()

    await initializeDeviceModel(progress)
    expect(create).toHaveBeenCalledOnce()
    const monitor = create.mock.calls[0][0].monitor
    const target = new EventTarget()
    monitor(target)
    const event = Object.assign(new Event('downloadprogress'), { loaded: 0.6 })
    target.dispatchEvent(event)
    expect(progress).toHaveBeenCalledWith(0.6)
    expect(destroy).toHaveBeenCalledOnce()
  })

  it('reports successful on-device inference and destroys the local session', async () => {
    const prompt = vi.fn().mockResolvedValue(' A private reflection ')
    const destroy = vi.fn()
    vi.stubGlobal('window', {
      LanguageModel: { availability: async () => 'available', create: async () => ({ prompt, destroy }) },
    })
    await expect(reflectLocally('Local prompt', 'Fallback')).resolves.toEqual({
      text: 'A private reflection', route: 'on_device',
    })
    expect(prompt).toHaveBeenCalledWith('Local prompt', { signal: expect.any(AbortSignal) })
    expect(destroy).toHaveBeenCalledOnce()
  })

  it('preserves local rules after a device-model failure', async () => {
    const prompt = vi.fn().mockRejectedValue(new Error('Session error'))
    const destroy = vi.fn()
    vi.stubGlobal('window', {
      LanguageModel: { availability: async () => 'available', create: async () => ({ prompt, destroy }) },
    })
    await expect(deviceSignalsCrisis('A missed opportunity')).resolves.toBe(false)
    await expect(reflectLocally('Local prompt', 'Fallback')).resolves.toEqual({ text: 'Fallback', route: 'local_rules' })
    expect(destroy).toHaveBeenCalledTimes(2)
  })
})
