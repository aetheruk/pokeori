import { iosStartupImages } from '@/components/pwa/ios-startup-images'
import { PwaRegister } from '@/components/pwa-register'
import { PwaEdgeNavigationGuard } from '@/components/pwa-edge-navigation-guard'
import { appSans } from '@/app/fonts'
import '@/styles/globals.css'
import type { Metadata, Viewport } from 'next'
import { Toaster } from '@/components/ui/sonner'
import { FrontendHapticsProvider } from '@/components/haptics/frontend-haptics-provider'

export const metadata: Metadata = {
  title: 'Pokeori',
  description: 'Explore, collect, catch, and battle in Pokeori.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Pokeori',
    startupImage: iosStartupImages,
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f9f9f9',
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <meta name="apple-mobile-web-app-title" content="Pokeori" />
      </head>
      <body className={`${appSans.variable} bg-game-canvas text-game-ink antialiased`}>
        <PwaRegister />
        <PwaEdgeNavigationGuard />
        <FrontendHapticsProvider>
          {children}
          <Toaster position="top-center" />
        </FrontendHapticsProvider>
      </body>
    </html>
  )
}
