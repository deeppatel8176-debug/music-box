import { EQ_FREQUENCIES, EQ_PRESETS } from '@shared/types'
import { usePlayer } from '../contexts/PlayerContext'
import { useSettings } from '../contexts/SettingsContext'

export function EqualizerPanel() {
  const { eqOpen, setEqOpen } = usePlayer()
  const { settings, update } = useSettings()
  if (!eqOpen) return null
  const eq = settings.eq

  return (
    <div className="fixed inset-0 z-[55] bg-black/30" onClick={() => setEqOpen(false)}>
      <div
        className="absolute bottom-28 left-1/2 w-[720px] max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Equalizer</h2>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={eq.enabled}
              onChange={(e) => update({ eq: { ...eq, enabled: e.target.checked } })}
            />
            On
          </label>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          {Object.keys(EQ_PRESETS).map((name) => (
            <button
              key={name}
              className={`rounded-full px-3 py-1.5 text-sm ${eq.preset === name ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
              onClick={() => {
                const preset = EQ_PRESETS[name]
                void update({ eq: { ...eq, preset: name, bass: preset.bass, treble: preset.treble, bands: preset.bands } })
              }}
            >
              {name}
            </button>
          ))}
          <button
            className="rounded-full bg-slate-100 px-3 py-1.5 text-sm dark:bg-slate-800"
            onClick={() =>
              void update({
                eq: {
                  enabled: eq.enabled,
                  preset: 'Normal',
                  bass: 0,
                  treble: 0,
                  bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
                }
              })
            }
          >
            Reset
          </button>
        </div>
        <div className="mb-4 grid grid-cols-2 gap-6">
          <Slider label="Bass" value={eq.bass} onChange={(bass) => update({ eq: { ...eq, bass, preset: 'Custom' } })} />
          <Slider label="Treble" value={eq.treble} onChange={(treble) => update({ eq: { ...eq, treble, preset: 'Custom' } })} />
        </div>
        <div className="flex items-end justify-between gap-2">
          {EQ_FREQUENCIES.map((freq, index) => (
            <label key={freq} className="flex flex-1 flex-col items-center gap-2 text-xs text-slate-500">
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={eq.bands[index] ?? 0}
                onChange={(e) => {
                  const bands = eq.bands.slice()
                  bands[index] = Number(e.target.value)
                  void update({ eq: { ...eq, bands, preset: 'Custom' } })
                }}
                className="h-32 w-6"
                style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              />
              {freq >= 1000 ? `${freq / 1000}k` : freq}
            </label>
          ))}
        </div>
      </div>
    </div>
  )
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-slate-500">
        {label}: {value} dB
      </span>
      <input type="range" min={-12} max={12} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
    </label>
  )
}
