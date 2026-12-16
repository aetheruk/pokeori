import { iosStartupImages } from '@/components/pwa/ios-startup-images'
import { PwaRegister } from '@/components/pwa-register'
import { PwaEdgeNavigationGuard } from '@/components/pwa-edge-navigation-guard'
import { appSans } from '@/app/fonts'
import '@/styles/globals.css'
import type { Metadata, Viewport } from 'next'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { headers } from 'next/headers'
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
  const nonce = (await headers()).get('x-nonce') || undefined
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-title" content="Pokeori" />
      </head>
      <body className={`${appSans.variable} bg-game-canvas text-game-ink antialiased`}>
        <ThemeProvider
          nonce={nonce}
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <PwaRegister />
          <PwaEdgeNavigationGuard />
          <FrontendHapticsProvider>
            {children}
            <Toaster position="top-center" />
          </FrontendHapticsProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
