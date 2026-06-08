import { Outlet } from 'react-router-dom'
import { Sparkles } from 'lucide-react'

export function AuthLayout() {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>

      <div className="hidden lg:flex items-center justify-center gradient-primary p-12">
        <div className="max-w-md text-white">
          <div className="flex items-center gap-2 mb-8">
            <div className="size-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Sparkles className="size-7" />
            </div>
            <span className="text-2xl font-bold">AllinOneSales</span>
          </div>

          <h2 className="text-3xl font-bold mb-4">Your AI Sales Command Center</h2>
          <p className="text-white/90 text-lg mb-8">
            Automate follow-ups, enrich leads, generate pitches, and close more deals with the power of AI.
          </p>

          <div className="space-y-4">
            {[
              '70% less manual work',
              '3x faster follow-ups',
              '45% higher conversion',
            ].map((text) => (
              <div key={text} className="flex items-center gap-3">
                <div className="size-8 rounded-full bg-white/20 flex items-center justify-center">✓</div>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
